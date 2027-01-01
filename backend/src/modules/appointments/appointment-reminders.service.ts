/**
 * Servicio de recordatorios automáticos de citas (Task 5.3)
 * Medical-System — Consultorio Médico Especializado (Venezuela)
 *
 * Principio SRP: orquesta el envío de recordatorios 48h/24h/día de cita.
 * Respeta consentimiento WhatsApp, horario 08:00-20:00 VET y evita duplicados
 * marcando los flags de la cita solo cuando el envío fue exitoso.
 */

import { Pool } from 'pg';
import { ReminderTemplateService } from '../reminder-templates/reminder-templates.service';
import { WhatsAppService } from '../whatsapp/whatsapp.service';
import {
  AppointmentReminderCandidate,
  buildReminderVariables,
  decideAppointmentReminder,
  reminderStageToFlag,
} from './appointment-reminders.helpers';

export interface ReminderRunResult {
  scanned: number;
  sent: number;
  skipped: number;
  failed: number;
  details: Array<{ appointmentId: string; stage?: string; outcome: string; error?: string }>;
}

export class AppointmentReminderService {
  constructor(
    private readonly pool: Pool,
    private readonly reminderTemplateService: ReminderTemplateService,
    private readonly whatsappService: WhatsAppService
  ) {}

  async listDueCandidates(referenceDate: Date = new Date()): Promise<AppointmentReminderCandidate[]> {
    const windowStart = new Date(referenceDate.getTime() - 2 * 60 * 60 * 1000);
    const windowEnd = new Date(referenceDate.getTime() + 3 * 24 * 60 * 60 * 1000);
    const result = await this.pool.query(
      `SELECT
         a.id,
         a.patient_id,
         a.doctor_id,
         a.specialty_id,
         a.appointment_date,
         a.status,
         a.reminder_48h_sent,
         a.reminder_24h_sent,
         a.confirmation_sent,
         COALESCE(a.reminder_day_sent, FALSE) AS reminder_day_sent,
         COALESCE(p.consent_whatsapp, FALSE) AS consent_whatsapp,
         p.whatsapp AS patient_whatsapp,
         p.first_name AS patient_first_name,
         p.last_name AS patient_last_name,
         COALESCE(NULLIF(TRIM(u.full_name), ''), 'el consultorio') AS doctor_full_name,
         COALESCE((SELECT address FROM clinic_config WHERE is_active = TRUE ORDER BY created_at DESC LIMIT 1), '') AS clinic_address
       FROM appointments a
       JOIN patients p ON p.id = a.patient_id
       LEFT JOIN users u ON u.id = a.doctor_id
       WHERE a.status IN ('scheduled', 'confirmed')
         AND a.appointment_date >= $1
         AND a.appointment_date <= $2
         AND COALESCE(p.consent_whatsapp, FALSE) = TRUE
         AND COALESCE(NULLIF(TRIM(p.whatsapp), ''), '') <> ''
         AND (
           COALESCE(a.reminder_48h_sent, FALSE) = FALSE
           OR COALESCE(a.reminder_24h_sent, FALSE) = FALSE
           OR COALESCE(a.reminder_day_sent, FALSE) = FALSE
         )
       ORDER BY a.appointment_date ASC`,
      [windowStart.toISOString(), windowEnd.toISOString()]
    );
    return result.rows.map((row) => ({
      id: row.id,
      patient_id: row.patient_id,
      doctor_id: row.doctor_id,
      specialty_id: row.specialty_id,
      appointment_date: new Date(row.appointment_date),
      status: row.status,
      reminder_48h_sent: row.reminder_48h_sent,
      reminder_24h_sent: row.reminder_24h_sent,
      confirmation_sent: row.confirmation_sent,
      reminder_day_sent: row.reminder_day_sent,
      consent_whatsapp: row.consent_whatsapp,
      patient_whatsapp: row.patient_whatsapp,
      patient_first_name: row.patient_first_name,
      patient_last_name: row.patient_last_name,
      doctor_full_name: row.doctor_full_name,
      clinic_address: row.clinic_address,
    }));
  }

  async runDueReminders(referenceDate: Date = new Date()): Promise<ReminderRunResult> {
    const candidates = await this.listDueCandidates(referenceDate);
    const result: ReminderRunResult = { scanned: candidates.length, sent: 0, skipped: 0, failed: 0, details: [] };

    for (const candidate of candidates) {
      const decision = decideAppointmentReminder(candidate, referenceDate);
      if (!decision) {
        result.skipped++;
        continue;
      }

      const rendered = await this.reminderTemplateService.resolveAndRender({
        specialty_id: candidate.specialty_id ?? undefined,
        stage: decision.stage,
        channel: 'whatsapp',
        variables: buildReminderVariables(candidate),
      });

      if (rendered.error || !rendered.rendered) {
        result.failed++;
        result.details.push({ appointmentId: candidate.id, stage: decision.stage, outcome: 'failed', error: rendered.error || 'No se pudo renderizar la plantilla' });
        continue;
      }

      const send = await this.whatsappService.sendTemplate({
        to: candidate.patient_whatsapp!,
        templateName: rendered.rendered.whatsapp_template_name || `appointment_${decision.stage}`,
        languageCode: 'es',
        parameters: [rendered.rendered.body],
        patientId: candidate.patient_id,
        appointmentId: candidate.id,
      });

      if (!send.success) {
        result.failed++;
        result.details.push({ appointmentId: candidate.id, stage: decision.stage, outcome: 'failed', error: send.error });
        continue;
      }

      const flag = reminderStageToFlag(decision.stage);
      await this.pool.query(
        `UPDATE appointments SET ${flag} = TRUE, updated_at = NOW() WHERE id = $1 AND ${flag} = FALSE`,
        [candidate.id]
      );
      result.sent++;
      result.details.push({ appointmentId: candidate.id, stage: decision.stage, outcome: 'sent' });
    }

    return result;
  }
}
