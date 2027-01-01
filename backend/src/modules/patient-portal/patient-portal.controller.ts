/**
 * Controladores y middleware del portal del paciente
 * Medical-System — Consultorio Médico Especializado (Venezuela)
 *
 * Principio SRP: traduce HTTP ↔ servicio, y genera documentos PDF con los
 * datos propios del paciente autenticado.
 */

import { Request, Response, NextFunction } from 'express';
import { config } from '../../config';
import { recordAudit } from '../admin/audit.helper';
import { generateInvoicePdf } from '../invoices/invoices.pdf';
import { enrichInvoicesWithDisplayAmounts } from '../invoices/invoice-display-amounts.helper';
import { resolveInvoiceIssuer } from '../invoices/invoice-issuer.helper';
import { generatePrescriptionPdf } from '../prescriptions/prescriptions.pdf';
import { PatientPortalService } from './patient-portal.service';
import { PortalListOptions } from './patient-portal.types';

export interface PortalRequest extends Request {
  portalPatientId?: string;
}

function getService(req: Request): PatientPortalService {
  return req.app.locals.patientPortalService;
}

function getPatientId(req: PortalRequest): string {
  return req.portalPatientId!;
}

function parseListOptions(req: Request): PortalListOptions {
  const rawScope = String(req.query.scope || 'all');
  const scope = rawScope === 'upcoming' || rawScope === 'history' ? rawScope : 'all';
  return {
    scope,
    limit: req.query.limit ? parseInt(String(req.query.limit), 10) : undefined,
    offset: req.query.offset ? parseInt(String(req.query.offset), 10) : undefined,
  };
}

function respondError(res: Response, error: any, fallback = 'Error al consultar el portal'): void {
  res.status(500).json({ error: error?.message || fallback });
}

/**
 * Middleware de autenticación específico del portal (token HMAC opaco).
 * No comparte el JWT del personal del consultorio.
 */
export function authenticatePortalMiddleware(
  req: PortalRequest,
  res: Response,
  next: NextFunction
): void {
  const authHeader = req.get('authorization') || '';
  const bearer = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  const token = bearer || String(req.get('x-portal-token') || '').trim();

  const patientId = token ? getService(req).verifyToken(token) : null;
  if (!patientId) {
    res.status(401).json({ error: 'Sesión del portal inválida o expirada' });
    return;
  }

  req.portalPatientId = patientId;
  next();
}

export async function portalLoginController(req: Request, res: Response): Promise<void> {
  const service = getService(req);
  const clientKey = req.ip || req.socket?.remoteAddress || 'unknown';
  try {
    const result = await service.login(req.body || {}, clientKey);
    res.json({ success: true, data: result });
  } catch (error: any) {
    res.status(401).json({ error: error.message || 'Cédula o fecha de nacimiento inválidos' });
  }
}

export async function portalMeController(req: PortalRequest, res: Response): Promise<void> {
  const patientId = getPatientId(req);
  try {
    const profile = await getService(req).getProfile(patientId);
    if (!profile) {
      res.status(404).json({ error: 'Paciente no encontrado' });
      return;
    }
    await recordAudit(req, {
      action: 'PATIENT_PORTAL_VIEW_PROFILE',
      tableName: 'patients',
      recordId: patientId,
    });
    res.json({ success: true, data: profile });
  } catch (error: any) {
    respondError(res, error);
  }
}

export async function portalAppointmentsController(
  req: PortalRequest,
  res: Response
): Promise<void> {
  const patientId = getPatientId(req);
  try {
    const appointments = await getService(req).listAppointments(
      patientId,
      parseListOptions(req)
    );
    res.json({ success: true, data: appointments });
  } catch (error: any) {
    respondError(res, error);
  }
}

export async function portalPrescriptionsController(
  req: PortalRequest,
  res: Response
): Promise<void> {
  const patientId = getPatientId(req);
  try {
    const prescriptions = await getService(req).listPrescriptions(
      patientId,
      parseListOptions(req)
    );
    await recordAudit(req, {
      action: 'PATIENT_PORTAL_VIEW_PRESCRIPTIONS',
      tableName: 'prescriptions',
      newValues: { patient_id: patientId, count: prescriptions.length },
    });
    res.json({ success: true, data: prescriptions });
  } catch (error: any) {
    respondError(res, error);
  }
}

export async function portalPrescriptionPdfController(
  req: PortalRequest,
  res: Response
): Promise<void> {
  const patientId = getPatientId(req);
  const service = getService(req);
  try {
    const prescription = await service.getPrescription(patientId, req.params.id);
    if (!prescription) {
      res.status(404).json({ error: 'Receta no encontrada' });
      return;
    }

    const profile = await service.getProfile(patientId);
    const clinicService = req.app.locals.clinicService;
    let clinicName: string | undefined;
    let clinicRif: string | undefined;
    let clinicAddress: string | undefined;
    try {
      const clinic = await clinicService?.getActiveConfig?.();
      if (clinic?.config) {
        clinicName = clinic.config.name;
        clinicRif = clinic.config.rif;
        clinicAddress = [clinic.config.address, clinic.config.city, clinic.config.state]
          .filter(Boolean)
          .join(', ');
      }
    } catch {
      // Datos del encabezado son opcionales
    }

    const pdf = await generatePrescriptionPdf(prescription as any, {
      doctorName: prescription.doctor_name || 'Médico tratante',
      patientName: profile?.full_name || 'Paciente',
      patientCedula: profile?.cedula || 'N/D',
      clinicName,
      clinicRif,
      clinicAddress,
    });

    await recordAudit(req, {
      action: 'PATIENT_PORTAL_DOWNLOAD_PRESCRIPTION',
      tableName: 'prescriptions',
      recordId: prescription.id,
      newValues: { patient_id: patientId },
    });

    const filename = `receta-${(prescription.prescription_number || prescription.id).replace(
      /[^A-Za-z0-9_-]/g,
      '-'
    )}.pdf`;
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `inline; filename="${filename}"`);
    res.setHeader('Content-Length', pdf.length);
    res.status(200).send(pdf);
  } catch (error: any) {
    respondError(res, error, 'No se pudo generar el PDF de la receta');
  }
}

export async function portalInvoicesController(
  req: PortalRequest,
  res: Response
): Promise<void> {
  const patientId = getPatientId(req);
  try {
    const invoices = await getService(req).listInvoices(patientId, parseListOptions(req));
    const enriched = await enrichInvoicesWithDisplayAmounts(req as any, invoices as any);
    await recordAudit(req, {
      action: 'PATIENT_PORTAL_VIEW_INVOICES',
      tableName: 'invoices',
      newValues: { patient_id: patientId, count: enriched.length },
    });
    res.json({ success: true, data: enriched });
  } catch (error: any) {
    respondError(res, error);
  }
}

export async function portalInvoicePdfController(
  req: PortalRequest,
  res: Response
): Promise<void> {
  const patientId = getPatientId(req);
  const service = getService(req);
  try {
    const invoice = await service.getInvoice(patientId, req.params.id);
    if (!invoice) {
      res.status(404).json({ error: 'Factura no encontrada' });
      return;
    }

    // El PDF requiere ítems, impuestos y datos del emisor: se reutiliza el
    // servicio de facturación tras haber verificado la propiedad del paciente.
    const invoiceService = req.app.locals.invoiceService;
    const full = await invoiceService?.getInvoiceById?.(invoice.id);
    const fullInvoice = full?.invoice;
    if (!fullInvoice || fullInvoice.patient_id !== patientId) {
      res.status(404).json({ error: 'Factura no encontrada' });
      return;
    }

    const [enrichedInvoice] = await enrichInvoicesWithDisplayAmounts(req as any, [fullInvoice]);
    const issuer = await resolveInvoiceIssuer(req);
    const pdf = await generateInvoicePdf(enrichedInvoice, issuer, {
      verifyUrl: config.seniatVerifyUrl || undefined,
      displayAmounts: enrichedInvoice.display_amounts,
    });

    await recordAudit(req, {
      action: 'PATIENT_PORTAL_DOWNLOAD_INVOICE',
      tableName: 'invoices',
      recordId: invoice.id,
      newValues: { patient_id: patientId, invoice_number: invoice.invoice_number },
    });

    const filename = `factura-${invoice.invoice_number.replace(/[^A-Za-z0-9_-]/g, '-')}.pdf`;
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `inline; filename="${filename}"`);
    res.setHeader('Content-Length', pdf.length);
    res.status(200).send(pdf);
  } catch (error: any) {
    respondError(res, error, 'No se pudo generar el PDF de la factura');
  }
}

export async function portalUpdateConsentsController(
  req: PortalRequest,
  res: Response
): Promise<void> {
  const patientId = getPatientId(req);
  try {
    const updated = await getService(req).updateConsents(patientId, req.body || {}, {
      userAgent: req.get('user-agent'),
    });
    if (!updated) {
      res.status(404).json({ error: 'Paciente no encontrado' });
      return;
    }
    res.json({ success: true, data: updated });
  } catch (error: any) {
    res.status(400).json({ error: error.message || 'Consentimiento inválido' });
  }
}
