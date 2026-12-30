/**
 * Controlador HTTP de plantillas de recordatorio según especialidad
 * Medical-System — Consultorio Médico Especializado (Venezuela)
 */

import { Response } from 'express';
import { AuthenticatedRequest } from '../auth/auth.controller';
import { ReminderTemplateService } from './reminder-templates.service';
import { REMINDER_CHANNELS, REMINDER_STAGES } from './reminder-templates.helpers';

function serviceOf(req: AuthenticatedRequest): ReminderTemplateService {
  return req.app.locals.reminderTemplateService;
}

export async function listReminderTemplatesController(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  try {
    const { specialty_id, channel, stage } = req.query as Record<string, string | undefined>;
    const result = await serviceOf(req).list({
      specialty_id,
      channel: channel && REMINDER_CHANNELS.includes(channel as any) ? (channel as any) : undefined,
      stage: stage && REMINDER_STAGES.includes(stage as any) ? (stage as any) : undefined,
    });
    res.json({ success: true, data: result.templates });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
}

export async function saveReminderTemplateController(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  try {
    const result = await serviceOf(req).save(req.body ?? {});
    if (result.error || !result.template) {
      res.status(400).json({ error: result.error || 'No se pudo guardar la plantilla' });
      return;
    }
    res.json({ success: true, data: result.template });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
}

export async function restoreReminderDefaultsController(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  try {
    const result = await serviceOf(req).restoreDefaults(req.params.specialtyId);
    if (result.error) {
      res.status(404).json({ error: result.error });
      return;
    }
    res.json({ success: true, data: result.templates });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
}

export async function previewReminderController(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  try {
    const result = await serviceOf(req).resolveAndRender(req.body ?? {});
    if (result.error || !result.rendered) {
      res.status(400).json({ error: result.error || 'No se pudo generar el recordatorio' });
      return;
    }
    res.json({ success: true, data: result.rendered });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
}
