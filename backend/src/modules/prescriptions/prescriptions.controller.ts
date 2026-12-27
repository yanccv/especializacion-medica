/**
 * Controlador de recetas
 * Medical-System — Consultorio Médico Especializado (Venezuela)
 */

import { Request, Response } from 'express';
import { config } from '../../config';
import { recordAudit } from '../admin/audit.helper';
import { PatientService } from '../patients/patients.service';
import { NotificationService } from '../notifications/notifications.service';
import { WhatsAppService } from '../whatsapp/whatsapp.service';
import { PrescriptionService } from './prescriptions.service';
import { generatePrescriptionPdf } from './prescriptions.pdf';
import { createPrescriptionAccessToken, verifyPrescriptionAccessToken } from './prescriptions.secure-link';

export interface AuthenticatedRequest extends Request {
  user?: {
    id: string;
    email: string;
    role_id: string;
    role_name: string;
    permissions: string[];
  };
}

export async function listPrescriptionsController(req: AuthenticatedRequest, res: Response): Promise<void> {
  const service: PrescriptionService = req.app.locals.prescriptionService;
  try {
    const result = await service.list({
      patient_id: req.query.patient_id as string | undefined,
      consultation_id: req.query.consultation_id as string | undefined,
      limit: req.query.limit ? parseInt(req.query.limit as string, 10) : undefined,
      offset: req.query.offset ? parseInt(req.query.offset as string, 10) : undefined,
    });
    res.json({ success: true, data: result });
  } catch (error: any) {
    res.status(400).json({ error: error.message });
  }
}

export async function getPrescriptionByIdController(req: AuthenticatedRequest, res: Response): Promise<void> {
  const service: PrescriptionService = req.app.locals.prescriptionService;
  const result = await service.getById(req.params.id);
  if (result.error || !result.prescription) {
    const status = /inválido/i.test(result.error || '') ? 400 : 404;
    res.status(status).json({ error: result.error || 'Receta no encontrada' });
    return;
  }
  res.json({ success: true, data: result.prescription });
}

export async function getPatientMedicationHistoryController(req: AuthenticatedRequest, res: Response): Promise<void> {
  const service: PrescriptionService = req.app.locals.prescriptionService;
  const result = await service.getMedicationHistory(req.params.id, {
    limit: req.query.limit ? parseInt(req.query.limit as string, 10) : undefined,
    offset: req.query.offset ? parseInt(req.query.offset as string, 10) : undefined,
  });
  if (result.error) {
    const status = /inválido/i.test(result.error) ? 400 : 500;
    res.status(status).json({ error: result.error });
    return;
  }
  res.json({ success: true, data: result.history });
}

export async function createPrescriptionController(req: AuthenticatedRequest, res: Response): Promise<void> {
  const service: PrescriptionService = req.app.locals.prescriptionService;
  try {
    const result = await service.create({
      ...(req.body || {}),
      doctor_id: (req.body?.doctor_id as string) || req.user?.id,
    });
    if (result.error || !result.prescription) {
      res.status(400).json({
        error: result.error || 'No se pudo crear la receta',
        alerts: result.alerts || [],
      });
      return;
    }
    await recordAudit(req, {
      action: 'CREATE',
      tableName: 'prescriptions',
      recordId: result.prescription.id,
      newValues: {
        patient_id: result.prescription.patient_id,
        prescription_type_id: result.prescription.prescription_type_id,
        items: result.prescription.items.length,
        alerts: (result.alerts || []).map((alert) => alert.type),
      },
    });
    res.status(201).json({ success: true, data: result.prescription, alerts: result.alerts || [] });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
}

export async function renewPrescriptionController(req: AuthenticatedRequest, res: Response): Promise<void> {
  const service: PrescriptionService = req.app.locals.prescriptionService;
  const result = await service.renew(req.params.id);
  if (result.error) {
    const status = result.error.includes('no encontrada')
      ? 404
      : 400;
    res.status(status).json({ error: result.error });
    return;
  }

  await recordAudit(req, {
    action: 'RENEW',
    tableName: 'prescriptions',
    recordId: result.prescription?.id,
    newValues: {
      renewal_count: result.prescription?.renewal_count,
      max_renewals: result.prescription?.max_renewals,
      prescription_number: result.prescription?.prescription_number,
    },
  });

  res.json({ success: true, data: result.prescription });
}

const ACCESS_TOKEN_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 días

function getAppBaseUrl(req: Request): string {
  return (process.env.APP_URL || `${req.protocol}://${req.get('host')}`).replace(/\/$/, '');
}

function buildSecureLink(req: Request, prescriptionId: string): string {
  const token = createPrescriptionAccessToken(prescriptionId, config.jwtAccessSecret, ACCESS_TOKEN_TTL_MS);
  return `${getAppBaseUrl(req)}/api/v1/prescriptions/${prescriptionId}/secure-pdf?token=${encodeURIComponent(token)}`;
}

async function loadPatient(patientService: PatientService | undefined, patientId: string) {
  if (!patientService?.getPatientById) return null;
  try {
    const result = await patientService.getPatientById(patientId);
    return result.patient || null;
  } catch {
    return null;
  }
}

async function buildPdfBuffer(req: AuthenticatedRequest, prescription: any): Promise<Buffer> {
  const patientService: PatientService | undefined = req.app.locals.patientService;
  const patient = await loadPatient(patientService, prescription.patient_id);
  const doctorName = req.user?.email || 'Médico tratante';
  const patientName = patient ? `${patient.first_name} ${patient.last_name}` : 'Paciente';
  const patientCedula = patient ? `${patient.cedula_type}-${patient.cedula_number}` : 'N/D';

  let clinicName: string | undefined;
  let clinicRif: string | undefined;
  let clinicAddress: string | undefined;
  const clinicService = req.app.locals.clinicService;
  if (clinicService?.getActiveConfig) {
    try {
      const clinic = await clinicService.getActiveConfig();
      if (clinic?.config) {
        clinicName = clinic.config.name;
        clinicRif = clinic.config.rif;
        clinicAddress = [clinic.config.address, clinic.config.city, clinic.config.state].filter(Boolean).join(', ');
      }
    } catch {
      // sin datos de consultorio
    }
  }

  return generatePrescriptionPdf(prescription, {
    doctorName,
    patientName,
    patientCedula,
    clinicName,
    clinicRif,
    clinicAddress,
  });
}

export async function getPrescriptionPdfController(req: AuthenticatedRequest, res: Response): Promise<void> {
  const service: PrescriptionService = req.app.locals.prescriptionService;
  const result = await service.getById(req.params.id);
  if (result.error || !result.prescription) {
    res.status(404).json({ error: result.error || 'Receta no encontrada' });
    return;
  }
  const pdf = await buildPdfBuffer(req, result.prescription);
  const filename = `receta-${(result.prescription.prescription_number || result.prescription.id).replace(/[^A-Za-z0-9_-]/g, '-')}.pdf`;
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `inline; filename="${filename}"`);
  res.setHeader('Content-Length', pdf.length);
  res.status(200).send(pdf);
}

export async function getPrescriptionSecurePdfController(req: Request, res: Response): Promise<void> {
  const token = String(req.query.token || '');
  const payload = verifyPrescriptionAccessToken(token, config.jwtAccessSecret);
  if (!payload || payload.prescriptionId !== req.params.id) {
    res.status(401).json({ error: 'Enlace inválido o expirado' });
    return;
  }
  const service: PrescriptionService = req.app.locals.prescriptionService;
  const result = await service.getById(req.params.id);
  if (result.error || !result.prescription) {
    res.status(404).json({ error: 'Receta no encontrada' });
    return;
  }

  // El token ya autoriza el acceso; incluimos datos mínimos del paciente.
  const patientService: PatientService | undefined = (req.app.locals as any).patientService;
  const patient = await loadPatient(patientService, result.prescription.patient_id);
  const patientName = patient ? `${patient.first_name} ${patient.last_name}` : 'Paciente';
  const patientCedula = patient ? `${patient.cedula_type}-${patient.cedula_number}` : 'N/D';

  let clinicName: string | undefined;
  let clinicRif: string | undefined;
  let clinicAddress: string | undefined;
  const clinicService = (req.app.locals as any).clinicService;
  if (clinicService?.getActiveConfig) {
    try {
      const clinic = await clinicService.getActiveConfig();
      if (clinic?.config) {
        clinicName = clinic.config.name;
        clinicRif = clinic.config.rif;
        clinicAddress = [clinic.config.address, clinic.config.city, clinic.config.state].filter(Boolean).join(', ');
      }
    } catch { /* opcional */ }
  }

  const pdf = await generatePrescriptionPdf(result.prescription, {
    doctorName: 'Médico tratante',
    patientName,
    patientCedula,
    clinicName,
    clinicRif,
    clinicAddress,
  });
  const filename = `receta-${(result.prescription.prescription_number || result.prescription.id).replace(/[^A-Za-z0-9_-]/g, '-')}.pdf`;
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `inline; filename="${filename}"`);
  res.setHeader('Content-Length', pdf.length);
  res.status(200).send(pdf);
}

export async function sendPrescriptionEmailController(req: AuthenticatedRequest, res: Response): Promise<void> {
  const service: PrescriptionService = req.app.locals.prescriptionService;
  const notificationService: NotificationService | undefined = req.app.locals.notificationService;
  const patientService: PatientService | undefined = req.app.locals.patientService;
  if (!notificationService) { res.status(500).json({ error: 'Servicio de notificaciones no disponible' }); return; }

  const result = await service.getById(req.params.id);
  if (result.error || !result.prescription) { res.status(404).json({ error: result.error || 'Receta no encontrada' }); return; }

  const patient = await loadPatient(patientService, result.prescription.patient_id);
  const to = (req.body?.to as string) || patient?.email;
  if (!to) { res.status(400).json({ error: 'El paciente no tiene correo registrado; indique "to" en el cuerpo' }); return; }

  const secureLink = buildSecureLink(req, result.prescription.id);
  const subject = `Receta médica ${result.prescription.prescription_number || ''}`.trim();
  const body = `Hola ${patient ? patient.first_name : ''},\n\nSu receta ${result.prescription.prescription_number || ''} está disponible.\nPuede descargarla de forma segura aquí: ${secureLink}\n\nEste enlace expira en 7 días.`;
  const send = await notificationService.sendEmail({ to, subject, body, html: body.replace(/\n/g, '<br>') });
  if (!send.success) { res.status(500).json({ error: send.error || 'No se pudo enviar el correo' }); return; }

  const logResult = await notificationService.createLog({
    patient_id: result.prescription.patient_id,
    prescription_id: result.prescription.id,
    channel: 'email',
    recipient: to,
    subject,
    body,
  });
  if (logResult.log?.id && send.message_id) {
    await notificationService.updateLogStatus(logResult.log.id, 'sent', send.message_id);
  }

  await service.markSent(result.prescription.id, { email: true });
  await recordAudit(req, { action: 'SEND_EMAIL', tableName: 'prescriptions', recordId: result.prescription.id, newValues: { to } });
  res.json({ success: true, data: { to, secureLink, notification: logResult.log || null, provider_message_id: send.message_id } });
}

export async function sendPrescriptionWhatsAppController(req: AuthenticatedRequest, res: Response): Promise<void> {
  const service: PrescriptionService = req.app.locals.prescriptionService;
  const notificationService: NotificationService | undefined = req.app.locals.notificationService;
  const whatsappService: WhatsAppService | undefined = req.app.locals.whatsappService;
  const patientService: PatientService | undefined = req.app.locals.patientService;
  if (!notificationService) { res.status(500).json({ error: 'Servicio de notificaciones no disponible' }); return; }

  const result = await service.getById(req.params.id);
  if (result.error || !result.prescription) { res.status(404).json({ error: result.error || 'Receta no encontrada' }); return; }

  const patient = await loadPatient(patientService, result.prescription.patient_id);
  const to = (req.body?.to as string) || patient?.whatsapp || patient?.phone;
  if (!to) { res.status(400).json({ error: 'El paciente no tiene WhatsApp/teléfono registrado; indique "to" en el cuerpo' }); return; }
  if (patient && patient.consent_whatsapp === false && !req.body?.to) {
    res.status(400).json({ error: 'El paciente no ha dado consentimiento para WhatsApp' });
    return;
  }

  const secureLink = buildSecureLink(req, result.prescription.id);
  const body = `Hola ${patient ? patient.first_name : ''}. Su receta ${result.prescription.prescription_number || ''} está lista. Descárguela aquí: ${secureLink}`;
  let delivery = 'queued';
  let providerMessageId: string | undefined;
  let notification = null;

  if (whatsappService) {
    const sent = await whatsappService.sendText({
      to,
      body,
      patientId: req.body?.to ? undefined : result.prescription.patient_id,
    });
    if (!sent.success) { res.status(400).json({ error: sent.error || 'No se pudo enviar por WhatsApp' }); return; }
    delivery = sent.mode === 'live' ? 'sent' : 'mock';
    providerMessageId = sent.messageId;
    const logResult = await notificationService.getLog(sent.logId!);
    notification = logResult.log ?? null;
  } else {
    const logResult = await notificationService.createLog({
      patient_id: result.prescription.patient_id,
      prescription_id: result.prescription.id,
      channel: 'whatsapp',
      recipient: to,
      subject: 'Receta lista',
      body,
    });
    if (logResult.error || !logResult.log) { res.status(500).json({ error: logResult.error || 'No se pudo registrar la notificación' }); return; }
    notification = logResult.log;
  }

  await service.markSent(result.prescription.id, { whatsapp: true });
  await recordAudit(req, { action: 'SEND_WHATSAPP', tableName: 'prescriptions', recordId: result.prescription.id, newValues: { to, provider_message_id: providerMessageId } });
  res.json({ success: true, data: { to, secureLink, notification, delivery, provider_message_id: providerMessageId } });
}
