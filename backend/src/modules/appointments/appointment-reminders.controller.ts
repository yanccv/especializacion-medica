/**
 * Controlador de recordatorios automáticos de citas (Task 5.3)
 * Medical-System — Consultorio Médico Especializado (Venezuela)
 */

import { Response } from 'express';
import { AuthenticatedRequest } from '../auth/auth.controller';
import { AppointmentReminderService } from './appointment-reminders.service';

function serviceOf(req: AuthenticatedRequest): AppointmentReminderService {
  return req.app.locals.appointmentReminderService;
}

export async function runAppointmentRemindersController(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  try {
    const result = await serviceOf(req).runDueReminders(new Date());
    res.json({ success: true, data: result });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
}
