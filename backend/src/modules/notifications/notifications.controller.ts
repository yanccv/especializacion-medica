/**
 * Controlador de notificaciones
 * Medical-System — Consultorio Médico Especializado (Venezuela)
 * 
 * Principio SRP: Solo maneja entrada/salida HTTP. Delega la lógica al servicio.
 */

import { Request, Response } from 'express';
import { NotificationService, MockEmailProvider } from './notifications.service';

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
 * POST /api/v1/notifications/templates
 * Crear una plantilla de notificación
 */
export async function createTemplateController(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  const notificationService: NotificationService =
    req.app.locals.notificationService;
  const input: any = req.body;

  try {
    const result = await notificationService.createTemplate(input);
    if (result.error) {
      res.status(400).json({ error: result.error });
      return;
    }
    res.status(201).json({ success: true, data: result.template });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
}

/**
 * GET /api/v1/notifications/templates
 * Listar plantillas de notificación
 */
export async function listTemplatesController(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  const notificationService: NotificationService =
    req.app.locals.notificationService;
  const channel: string | undefined = req.query.channel as string;

  try {
    const result = await notificationService.listTemplates(channel);
    res.json({ success: true, data: result.templates });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
}

/**
 * GET /api/v1/notifications/templates/:id
 * Obtener plantilla por ID
 */
export async function getTemplateController(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  const notificationService: NotificationService =
    req.app.locals.notificationService;
  const { id } = req.params;

  if (!id) {
    res.status(400).json({ error: 'ID de plantilla es requerido' });
    return;
  }

  try {
    const result = await notificationService.getTemplate(id);
    if (result.error) {
      res.status(404).json({ error: result.error });
      return;
    }
    res.json({ success: true, data: result.template });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
}

/**
 * POST /api/v1/notifications/email
 * Enviar correo electrónico directo
 */
export async function sendEmailController(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  const notificationService: NotificationService =
    req.app.locals.notificationService;
  const input: any = req.body;

  try {
    const result = await notificationService.sendEmail(input);
    if (!result.success) {
      res.status(400).json({ error: result.error });
      return;
    }
    res.json({ success: true, data: { message_id: result.message_id } });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
}

/**
 * POST /api/v1/notifications/send-email-template
 * Enviar correo usando una plantilla
 */
export async function sendEmailTemplateController(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  const notificationService: NotificationService =
    req.app.locals.notificationService;
  const {
    template_id,
    recipient,
    template_values,
    patient_id,
    appointment_id,
    invoice_id,
    prescription_id,
  }: {
    template_id?: string;
    recipient?: string;
    template_values?: Record<string, string>;
    patient_id?: string;
    appointment_id?: string;
    invoice_id?: string;
    prescription_id?: string;
  } = req.body;

  if (!template_id || !recipient) {
    res.status(400).json({ error: 'ID de plantilla y destinatario son requeridos' });
    return;
  }

  try {
    // Obtener la plantilla
    const templateResult = await notificationService.getTemplate(template_id);
    if (templateResult.error || !templateResult.template) {
      res.status(404).json({ error: 'Plantilla no encontrada' });
      return;
    }

    const template = templateResult.template;

    // Enviar con plantilla
    const result = await notificationService.sendEmailWithTemplate(
      template,
      recipient,
      template_values || {},
      patient_id,
      appointment_id,
      invoice_id,
      prescription_id
    );

    if (result.error) {
      res.status(400).json({ error: result.error });
      return;
    }

    res.json({
      success: true,
      data: {
        log_id: result.log?.id,
        status: result.log?.status,
        message_id: result.log?.provider_message_id,
      },
    });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
}

/**
 * GET /api/v1/notifications/logs
 * Listar logs de notificación
 */
export async function listLogsController(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  const notificationService: NotificationService =
    req.app.locals.notificationService;

  const filters: any = {
    channel: req.query.channel as any,
    status: req.query.status as any,
    recipient: req.query.recipient as string,
    patient_id: req.query.patient_id as string,
    date_from: req.query.date_from as string,
    date_to: req.query.date_to as string,
    limit: req.query.limit ? parseInt(req.query.limit as string, 10) : undefined,
    offset: req.query.offset ? parseInt(req.query.offset as string, 10) : undefined,
  };

  try {
    const result = await notificationService.listLogs(filters);
    res.json({
      success: true,
      data: result.notifications,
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
 * GET /api/v1/notifications/logs/:id
 * Obtener log de notificación por ID
 */
export async function getLogController(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  const notificationService: NotificationService =
    req.app.locals.notificationService;
  const { id } = req.params;

  if (!id) {
    res.status(400).json({ error: 'ID de notificación es requerido' });
    return;
  }

  try {
    const result = await notificationService.getLog(id);
    if (result.error) {
      res.status(404).json({ error: result.error });
      return;
    }
    res.json({ success: true, data: result.log });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
}

/**
 * POST /api/v1/notifications/render-template
 * Renderizar una plantilla con valores (para prueba previa)
 */
export async function renderTemplateController(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  const notificationService: NotificationService =
    req.app.locals.notificationService;
  const { template, values }: {
    template?: string;
    values?: Record<string, string>;
  } = req.body;

  if (!template) {
    res.status(400).json({ error: 'Plantilla es requerida' });
    return;
  }

  try {
    const rendered = notificationService.renderTemplate(template, values || {});
    res.json({ success: true, data: { rendered } });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
}