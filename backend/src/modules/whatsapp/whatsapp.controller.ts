/**
 * Controlador de WhatsApp Business API (Task 5.1)
 * Medical-System — Consultorio Médico Especializado (Venezuela)
 *
 * Principio SRP: solo maneja entrada/salida HTTP; delega al servicio.
 */

import { Request, Response } from 'express';
import { recordAudit } from '../admin/audit.helper';
import { WhatsAppService } from './whatsapp.service';
import { parseWhatsAppWebhookPayload } from './whatsapp.validation';

interface WhatsAppRequest extends Request {
  rawBody?: string;
  user?: {
    id: string;
    email: string;
    role_id: string;
    role_name: string;
    permissions: string[];
  };
}

function getService(req: WhatsAppRequest): WhatsAppService | undefined {
  return req.app.locals.whatsappService as WhatsAppService | undefined;
}

/** GET /api/v1/whatsapp/config */
export async function getWhatsAppConfigController(
  req: WhatsAppRequest,
  res: Response
): Promise<void> {
  const service = getService(req);
  if (!service) {
    res.status(500).json({ error: 'Servicio de WhatsApp Business no disponible' });
    return;
  }
  try {
    res.json({ success: true, data: await service.getStatus() });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
}

/** PUT /api/v1/whatsapp/config */
export async function updateWhatsAppConfigController(
  req: WhatsAppRequest,
  res: Response
): Promise<void> {
  const service = getService(req);
  if (!service) {
    res.status(500).json({ error: 'Servicio de WhatsApp Business no disponible' });
    return;
  }
  try {
    const { mode, apiUrl, phoneNumberId, accessToken, verifyToken, defaultLanguage, isEnabled } = req.body ?? {};
    const result = await service.updateConfig(
      { mode, apiUrl, phoneNumberId, accessToken, verifyToken, defaultLanguage, isEnabled },
      req.user?.id
    );
    if (result.error) {
      res.status(400).json({ error: result.error });
      return;
    }
    await recordAudit(req, {
      action: 'UPDATE_WHATSAPP_CONFIG',
      tableName: 'whatsapp_config',
      recordId: '1',
      newValues: { ...result.status, access_token: accessToken ? '***actualizado***' : undefined },
    });
    res.json({ success: true, data: result.status });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
}

/** POST /api/v1/whatsapp/test — envía un mensaje de texto de prueba */
export async function sendWhatsAppTestController(
  req: WhatsAppRequest,
  res: Response
): Promise<void> {
  const service = getService(req);
  if (!service) {
    res.status(500).json({ error: 'Servicio de WhatsApp Business no disponible' });
    return;
  }
  const { to, body } = req.body ?? {};
  if (!to) {
    res.status(400).json({ error: 'El destinatario "to" es requerido' });
    return;
  }
  try {
    const result = await service.sendText({
      to,
      body: body?.trim() || 'Mensaje de prueba de Medical-System',
    });
    if (!result.success) {
      res.status(400).json({ error: result.error });
      return;
    }
    await recordAudit(req, {
      action: 'SEND_WHATSAPP_TEST',
      tableName: 'notification_logs',
      recordId: result.logId,
      newValues: { to, mode: result.mode, message_id: result.messageId },
    });
    res.json({
      success: true,
      data: {
        message_id: result.messageId,
        mode: result.mode,
        notification_id: result.logId,
      },
    });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
}

/** POST /api/v1/whatsapp/templates/:templateName/send */
export async function sendWhatsAppTemplateController(
  req: WhatsAppRequest,
  res: Response
): Promise<void> {
  const service = getService(req);
  if (!service) {
    res.status(500).json({ error: 'Servicio de WhatsApp Business no disponible' });
    return;
  }
  const { to, parameters, languageCode, patient_id, appointment_id, invoice_id, prescription_id } = req.body ?? {};
  if (!to || !req.params.templateName) {
    res.status(400).json({ error: 'Destinatario y nombre de plantilla son requeridos' });
    return;
  }
  try {
    const result = await service.sendTemplate({
      to,
      templateName: req.params.templateName,
      languageCode,
      parameters,
      patientId: patient_id,
      appointmentId: appointment_id,
      invoiceId: invoice_id,
      prescriptionId: prescription_id,
    });
    if (!result.success) {
      res.status(400).json({ error: result.error });
      return;
    }
    res.json({
      success: true,
      data: {
        message_id: result.messageId,
        mode: result.mode,
        notification_id: result.logId,
      },
    });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
}

/** GET /api/v1/whatsapp/webhook — verificación de Meta */
export async function verifyWhatsAppWebhookController(
  req: WhatsAppRequest,
  res: Response
): Promise<void> {
  const service = getService(req);
  if (!service) {
    res.status(500).send('Servicio no disponible');
    return;
  }
  const challenge = await service.verifyWebhook(
    req.query['hub.mode'] as string | undefined,
    req.query['hub.verify_token'] as string | undefined,
    req.query['hub.challenge'] as string | undefined
  );
  if (challenge === null) {
    res.status(403).send('Token de verificación inválido');
    return;
  }
  res.status(200).send(challenge);
}

/** POST /api/v1/whatsapp/webhook — actualizaciones de estado de Meta */
export async function whatsAppWebhookController(
  req: WhatsAppRequest,
  res: Response
): Promise<void> {
  const service = getService(req);
  if (!service) {
    res.status(500).json({ error: 'Servicio de WhatsApp Business no disponible' });
    return;
  }

  const status = await service.getStatus();
  const rawBody = req.rawBody ?? JSON.stringify(req.body ?? {});
  const signature = req.header('X-Hub-Signature-256');
  const verifyToken = req.query['hub.verify_token'] as string | undefined;

  let authorized = false;
  if (status.app_secret_configured) {
    authorized = service.verifyWebhookSignature(rawBody, signature);
  } else if (status.verify_token_configured && verifyToken) {
    authorized = await service.isWebhookTokenValid(verifyToken);
  }

  if (!authorized) {
    res.status(401).json({ error: 'Firma o token de webhook inválido' });
    return;
  }

  const updates = parseWhatsAppWebhookPayload(req.body);
  const result = await service.handleWebhookStatuses(updates);
  res.json({ success: true, data: { received: updates.length, updated: result.updated } });
}
