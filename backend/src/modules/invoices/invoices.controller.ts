/**
 * Controlador de facturación
 * Medical-System — Consultorio Médico Especializado (Venezuela)
 * 
 * Principio SRP: Solo maneja entrada/salida HTTP. Delega la lógica al servicio.
 */

import { Request, Response } from 'express';
import { InvoiceService } from './invoices.service';
import { generateInvoicePdf } from './invoices.pdf';
import { enrichInvoicesWithDisplayAmounts } from './invoice-display-amounts.helper';
import { IInvoiceXmlService } from './invoices.xml.service';
import { IInvoiceXmlSignatureService } from './invoices.xml-signature.service';
import { config } from '../../config';
import { resolveInvoiceIssuer } from './invoice-issuer.helper';
import { SeniatSubmissionService } from './seniat-submission.service';
import { buildInvoiceQrData, generateInvoiceQrPng } from './invoice-qr';
import { recordAudit } from '../admin/audit.helper';

export interface AuthenticatedRequest extends Request {
  user?: {
    id: string;
    email: string;
    role_id: string;
    role_name: string;
    permissions: string[];
  };
}

/**
 * GET /api/v1/invoices
 * Listar facturas con filtros y paginación
 */
export async function listInvoicesController(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  const invoiceService: InvoiceService = req.app.locals.invoiceService;

  const filters: any = {
    patient_id: req.query.patient_id as string,
    user_id: req.query.user_id as string,
    status: req.query.status as any,
    currency: req.query.currency as any,
    date_from: req.query.date_from as string,
    date_to: req.query.date_to as string,
    limit: req.query.limit ? parseInt(req.query.limit as string, 10) : undefined,
    offset: req.query.offset ? parseInt(req.query.offset as string, 10) : undefined,
  };

  try {
    const result = await invoiceService.listInvoices(filters);
    const invoices = await enrichInvoicesWithDisplayAmounts(req, result.invoices);
    res.json({
      success: true,
      data: invoices,
      meta: {
        total: result.total,
        limit: result.limit,
        offset: result.offset,
      },
    });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
}

/**
 * GET /api/v1/invoices/:id
 * Obtener factura por ID
 */
export async function getInvoiceByIdController(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  const invoiceService: InvoiceService = req.app.locals.invoiceService;
  const { id } = req.params;

  if (!id) {
    res.status(400).json({ error: 'ID de factura es requerido' });
    return;
  }

  try {
    const result = await invoiceService.getInvoiceById(id);
    if (result.error) {
      res.status(404).json({ error: result.error });
      return;
    }
    const [invoice] = await enrichInvoicesWithDisplayAmounts(req, [result.invoice!]);
    res.json({ success: true, data: invoice });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
}

/**
 * GET /api/v1/invoices/:id/pdf
 * Generar y descargar el PDF de una factura
 */
export async function getInvoicePdfController(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  const invoiceService: InvoiceService = req.app.locals.invoiceService;
  const { id } = req.params;

  if (!id) {
    res.status(400).json({ error: 'ID de factura es requerido' });
    return;
  }

  try {
    const result = await invoiceService.getInvoiceById(id);
    if (result.error || !result.invoice) {
      res.status(404).json({ error: result.error || 'Factura no encontrada' });
      return;
    }

    // El emisor es opcional: si el servicio de consultorio está disponible se
    // usa su configuración; si no, el PDF usa los datos propios de la factura.
    const issuer = await resolveInvoiceIssuer(req);

    const [enrichedInvoice] = await enrichInvoicesWithDisplayAmounts(req, [result.invoice!]);
    const pdf = await generateInvoicePdf(enrichedInvoice, issuer, {
      verifyUrl: config.seniatVerifyUrl || undefined,
      displayAmounts: enrichedInvoice.display_amounts,
    });
    const filename = `factura-${result.invoice.invoice_number.replace(
      /[^A-Za-z0-9_-]/g,
      '-'
    )}.pdf`;

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `inline; filename="${filename}"`);
    res.setHeader('Content-Length', pdf.length);
    res.status(200).send(pdf);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
}

/**
 * GET /api/v1/invoices/:id/qr
 * Generar el PNG del QR de verificación de una factura autorizada
 */
export async function getInvoiceQrController(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  const invoiceService: InvoiceService = req.app.locals.invoiceService;
  const { id } = req.params;

  if (!id) {
    res.status(400).json({ error: 'ID de factura es requerido' });
    return;
  }

  try {
    const result = await invoiceService.getInvoiceById(id);
    if (result.error || !result.invoice) {
      res.status(404).json({ error: result.error || 'Factura no encontrada' });
      return;
    }

    const invoice = result.invoice;
    if (!invoice.seniat_authorization_number || !invoice.seniat_control_code) {
      res.status(400).json({ error: 'La factura no está autorizada por SENIAT' });
      return;
    }

    const qrData = buildInvoiceQrData(invoice, {
      verifyUrl: config.seniatVerifyUrl || undefined,
    });
    const png = await generateInvoiceQrPng(qrData);
    const filename = `factura-${invoice.invoice_number.replace(/[^A-Za-z0-9_-]/g, '-')}-qr.png`;
    res.setHeader('Content-Type', 'image/png');
    res.setHeader('Content-Disposition', `inline; filename="${filename}"`);
    res.setHeader('Content-Length', png.length);
    res.status(200).send(png);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
}

/**
 * GET /api/v1/invoices/:id/xml
 * Generar el XML referencial SENIAT de una factura
 */
async function buildInvoiceXmlForRequest(req: AuthenticatedRequest, invoice: any): Promise<string> {
  const xmlService: IInvoiceXmlService = req.app.locals.invoiceXmlService;
  const issuer = await resolveInvoiceIssuer(req);

  const xmlResult = xmlService.generate(invoice, issuer, {
    establishmentCode: config.seniatEstablishmentCode,
    pointOfSale: config.seniatPointOfSale,
  });
  if (xmlResult.error || !xmlResult.xml) {
    throw new Error(xmlResult.error || 'No se pudo generar el XML');
  }
  return xmlResult.xml;
}

export async function getInvoiceXmlController(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  const invoiceService: InvoiceService = req.app.locals.invoiceService;
  const { id } = req.params;

  if (!id) {
    res.status(400).json({ error: 'ID de factura es requerido' });
    return;
  }

  try {
    const result = await invoiceService.getInvoiceById(id);
    if (result.error || !result.invoice) {
      res.status(404).json({ error: result.error || 'Factura no encontrada' });
      return;
    }

    const xml = await buildInvoiceXmlForRequest(req, result.invoice);
    const filename = `factura-${result.invoice.invoice_number.replace(
      /[^A-Za-z0-9_-]/g,
      '-'
    )}.xml`;
    res.setHeader('Content-Type', 'application/xml; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.status(200).send(xml);
  } catch (error: any) {
    res.status(400).json({ error: error.message });
  }
}

/**
 * GET /api/v1/invoices/:id/xml-signed
 * Generar y firmar digitalmente el XML de factura con el certificado del consultorio
 */
export async function getInvoiceSignedXmlController(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  const invoiceService: InvoiceService = req.app.locals.invoiceService;
  const signatureService: IInvoiceXmlSignatureService = req.app.locals.invoiceXmlSignatureService;
  const { id } = req.params;

  if (!id) {
    res.status(400).json({ error: 'ID de factura es requerido' });
    return;
  }

  try {
    const result = await invoiceService.getInvoiceById(id);
    if (result.error || !result.invoice) {
      res.status(404).json({ error: result.error || 'Factura no encontrada' });
      return;
    }

    const xml = await buildInvoiceXmlForRequest(req, result.invoice);
    const signed = signatureService.sign(xml);
    if (signed.error || !signed.signedXml) {
      res.status(400).json({ error: signed.error || 'No se pudo firmar el XML' });
      return;
    }

    const filename = `factura-${result.invoice.invoice_number.replace(
      /[^A-Za-z0-9_-]/g,
      '-'
    )}-firmada.xml`;
    res.setHeader('Content-Type', 'application/xml; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.status(200).send(signed.signedXml);
  } catch (error: any) {
    res.status(400).json({ error: error.message });
  }
}

/**
 * GET /api/v1/invoices/number/:invoiceNumber
 * Obtener factura por número
 */
export async function getInvoiceByNumberController(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  const invoiceService: InvoiceService = req.app.locals.invoiceService;
  const { invoiceNumber } = req.params;

  if (!invoiceNumber) {
    res.status(400).json({ error: 'Número de factura es requerido' });
    return;
  }

  try {
    const result = await invoiceService.getInvoiceByNumber(invoiceNumber);
    if (result.error) {
      res.status(404).json({ error: result.error });
      return;
    }
    const [invoice] = await enrichInvoicesWithDisplayAmounts(req, [result.invoice!]);
    res.json({ success: true, data: invoice });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
}

/**
 * POST /api/v1/invoices
 * Crear una nueva factura
 */
export async function createInvoiceController(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  const invoiceService: InvoiceService = req.app.locals.invoiceService;
  const input: any = req.body;

  // Inyectar user_id desde el usuario autenticado
  if (req.user) {
    input.user_id = req.user.id;
  }

  // Inyectar clinicRif desde app.locals (configurado en el inicio)
  const clinicRif = req.app.locals.clinicRif;

  // Tasa de IVA vigente (tax_rates) con fallback a clinic_config.tax_rate / 16%
  let defaultTaxRate = 16.00;
  const taxRateService = req.app.locals.taxRateService;
  if (taxRateService?.getActive) {
    try {
      const activeVat = await taxRateService.getActive('IVA');
      if (activeVat?.tax_rate?.percentage !== undefined) {
        defaultTaxRate = Number(activeVat.tax_rate.percentage);
      }
    } catch {
      // se usa el fallback
    }
  }
  if (defaultTaxRate === 16.00) {
    const clinicService = req.app.locals.clinicService;
    if (clinicService?.getActiveConfig) {
      try {
        const clinic = await clinicService.getActiveConfig();
        if (clinic?.config?.tax_rate !== undefined && clinic.config.tax_rate !== null) {
          defaultTaxRate = Number(clinic.config.tax_rate);
        }
      } catch {
        defaultTaxRate = 16.00;
      }
    }
  }

  // Resolver servicios médicos seleccionados desde el catálogo (precio e IVA incluido
  // vienen del servicio, no del cliente)
  const medicalServiceService = req.app.locals.medicalServiceService;
  if (Array.isArray(input.items) && medicalServiceService?.getById) {
    const resolvedItems = [];
    for (const item of input.items) {
      if (!item.medical_service_id) {
        resolvedItems.push(item);
        continue;
      }
      try {
        const result = await medicalServiceService.getById(item.medical_service_id);
        if (result.error || !result.service) {
          res.status(400).json({ error: 'Servicio médico seleccionado no encontrado' });
          return;
        }
        const service = result.service;
        if (!service.is_active) {
          res.status(400).json({ error: `El servicio "${service.name}" no está activo` });
          return;
        }
        if (
          req.user?.role_name !== 'administrador' &&
          service.doctor_id !== req.user?.id
        ) {
          res.status(403).json({ error: 'El servicio médico no pertenece al médico autenticado' });
          return;
        }
        const { tax_rate: _ignoredRate, unit_price: _ignoredPrice, description: _ignoredDesc, ...rest } = item;
        resolvedItems.push({
          ...rest,
          description: service.name,
          unit_price: service.unit_price,
          includes_iva: service.includes_iva,
        });
      } catch (error: any) {
        res.status(500).json({ error: error.message });
        return;
      }
    }
    input.items = resolvedItems;
  }

  try {
    const result = await invoiceService.createInvoice(
      input,
      req.user!.id,
      clinicRif,
      defaultTaxRate
    );
    if (result.error) {
      res.status(400).json({ error: result.error });
      return;
    }
    await recordAudit(req, {
      action: 'CREATE',
      tableName: 'invoices',
      recordId: result.invoice?.id,
      newValues: {
        invoice_number: result.invoice?.invoice_number,
        total: result.invoice?.total,
        currency: result.invoice?.currency,
      },
    });
    const [invoice] = await enrichInvoicesWithDisplayAmounts(req, [result.invoice!]);
    res.status(201).json({ success: true, data: invoice });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
}

/**
 * PUT /api/v1/invoices/:id
 * Actualizar una factura existente (solo si está en draft)
 */
export async function updateInvoiceController(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  const invoiceService: InvoiceService = req.app.locals.invoiceService;
  const { id } = req.params;
  const input: any = req.body;

  if (!id) {
    res.status(400).json({ error: 'ID de factura es requerido' });
    return;
  }

  try {
    const result = await invoiceService.updateInvoice(id, input);
    if (result.error) {
      res.status(400).json({ error: result.error });
      return;
    }
    await recordAudit(req, {
      action: 'UPDATE',
      tableName: 'invoices',
      recordId: id,
      newValues: input,
    });
    const [invoice] = await enrichInvoicesWithDisplayAmounts(req, [result.invoice!]);
    res.json({ success: true, data: invoice });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
}

/**
 * POST /api/v1/invoices/:id/annul
 * Anular una factura
 */
export async function annulInvoiceController(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  const invoiceService: InvoiceService = req.app.locals.invoiceService;
  const { id } = req.params;
  const { reason }: { reason?: string } = req.body;

  if (!id) {
    res.status(400).json({ error: 'ID de factura es requerido' });
    return;
  }

  if (!reason) {
    res.status(400).json({ error: 'Motivo de anulación es requerido' });
    return;
  }

  try {
    const result = await invoiceService.annulInvoice(id, reason);
    if (!result.success) {
      res.status(400).json({ error: result.error });
      return;
    }
    await recordAudit(req, {
      action: 'ANNUL',
      tableName: 'invoices',
      recordId: id,
      newValues: { reason },
    });
    res.json({ success: true, message: 'Factura anulada correctamente' });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
}

/**
 * POST /api/v1/invoices/:id/authorize-seniat
 * Autorizar factura ante el SENIAT
 */
export async function authorizeSeniatController(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  const invoiceService: InvoiceService = req.app.locals.invoiceService;
  const { id } = req.params;
  const { authorization_number, control_code, authorized_at }: {
    authorization_number?: string;
    control_code?: string;
    authorized_at?: string;
  } = req.body;

  if (!id) {
    res.status(400).json({ error: 'ID de factura es requerido' });
    return;

  }

  if (!authorization_number || !control_code) {
    res.status(400).json({
      error: 'Número de autorización y código de control son requeridos',
    });
    return;
  }

  const authorizedAt = authorized_at ? new Date(authorized_at) : new Date();
  const logRepository = req.app.locals.seniatAuthorizationLogRepository;

  try {
    const result = await invoiceService.authorizeWithSeniat(
      id,
      authorization_number,
      control_code,
      authorizedAt
    );
    if (result.error) {
      if (logRepository) {
        try {
          await logRepository.create({
            invoiceId: id,
            responseStatus: 'error',
            errorMessage: result.error,
          });
        } catch (logError: any) {
          console.warn(`No se pudo registrar el log de autorización SENIAT: ${logError?.message || 'desconocido'}`);
        }
      }
      res.status(400).json({ error: result.error });
      return;
    }
    if (logRepository) {
      try {
        await logRepository.create({
          invoiceId: id,
          responseStatus: 'accepted',
          authorizationNumber: authorization_number,
          controlCode: control_code,
          authorizedAt,
        });
      } catch (logError: any) {
        console.warn(`No se pudo registrar el log de autorización SENIAT: ${logError?.message || 'desconocido'}`);
      }
    }
    await recordAudit(req, {
      action: 'AUTHORIZE_SENIAT',
      tableName: 'invoices',
      recordId: id,
      newValues: {
        authorization_number,
        control_code,
        authorized_at,
      },
    });
    const [invoice] = await enrichInvoicesWithDisplayAmounts(req, [result.invoice!]);
    res.json({ success: true, data: invoice });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
}

/**
 * POST /api/v1/invoices/:id/send-seniat
 * Genera, firma y envía la factura al web service del SENIAT, registrando la autorización
 */
export async function sendInvoiceToSeniatController(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  const submissionService: SeniatSubmissionService | undefined = req.app.locals.seniatSubmissionService;
  if (!submissionService) {
    res.status(500).json({ error: 'Servicio de envío al SENIAT no disponible' });
    return;
  }

  const { id } = req.params;
  if (!id) {
    res.status(400).json({ error: 'ID de factura es requerido' });
    return;
  }

  try {
    const issuer = await resolveInvoiceIssuer(req);
    const outcome = await submissionService.submit(id, issuer, {
      establishmentCode: config.seniatEstablishmentCode,
      pointOfSale: config.seniatPointOfSale,
    });

    if (!outcome.success) {
      res.status(outcome.external ? 502 : 400).json({
        error: outcome.error || 'No se pudo enviar la factura al SENIAT',
        authorization: outcome.authorization,
      });
      return;
    }

    await recordAudit(req, {
      action: 'SEND_SENIAT',
      tableName: 'invoices',
      recordId: id,
      newValues: {
        authorization_number: outcome.authorization?.authorizationNumber,
        control_code: outcome.authorization?.controlCode,
        status: 'authorized',
      },
    });

    res.json({
      success: true,
      data: outcome.invoice,
      authorization: outcome.authorization,
    });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
}

/**
 * POST /api/v1/invoices/:id/payment (y alias /:id/payments)
 * Registrar un pago (parcial o total) para una factura
 */
export async function recordPaymentController(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  const invoiceService: InvoiceService = req.app.locals.invoiceService;
  const { id } = req.params;
  const { amount, method, reference, currency, notes, exchange_rate, paid_at } = req.body ?? {};

  if (!id) {
    res.status(400).json({ error: 'ID de factura es requerido' });
    return;
  }

  if (amount === undefined || amount === null || !method) {
    res.status(400).json({ error: 'Monto y método de pago son requeridos' });
    return;
  }

  try {
    const result = await invoiceService.recordPayment(id, amount, method, reference, {
      currency,
      notes,
      exchange_rate,
      paid_at,
    });
    if (result.error) {
      res.status(400).json({ error: result.error });
      return;
    }
    await recordAudit(req, {
      action: 'RECORD_PAYMENT',
      tableName: 'payments',
      recordId: result.payment?.id ?? id,
      newValues: {
        amount: result.payment?.amount,
        method: result.payment?.method,
        currency: result.payment?.currency,
        reference: result.payment?.reference,
        notes: result.payment?.notes,
      },
    });
    const [invoice] = await enrichInvoicesWithDisplayAmounts(req, [result.invoice!]);
    res.status(201).json({ success: true, data: invoice, payment: result.payment });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
}

/**
 * GET /api/v1/invoices/:id/payments
 * Historial de pagos de una factura
 */
export async function getInvoicePaymentsController(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  const invoiceService: InvoiceService = req.app.locals.invoiceService;
  const { id } = req.params;
  try {
    const result = await invoiceService.getInvoicePayments(id);
    if (result.error) {
      res.status(404).json({ error: result.error });
      return;
    }
    res.json({ success: true, data: result.payments });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
}