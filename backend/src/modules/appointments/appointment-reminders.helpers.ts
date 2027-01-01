/**
 * Helpers puros para el flujo automático de recordatorios de citas (Task 5.3)
 * Medical-System — Consultorio Médico Especializado (Venezuela)
 *
 * Principio SRP: decide qué recordatorio corresponde y construye variables
 * logísticas. Sin BD ni HTTP. No incluye datos clínicos sensibles.
 */

import { ReminderStage } from '../reminder-templates/reminder-templates.helpers';

export interface AppointmentReminderCandidate {
  id: string;
  patient_id: string;
  doctor_id: string;
  specialty_id?: string | null;
  appointment_date: Date | string;
  status: string;
  reminder_48h_sent: boolean;
  reminder_24h_sent: boolean;
  confirmation_sent: boolean;
  reminder_day_sent: boolean;
  consent_whatsapp: boolean;
  patient_whatsapp?: string | null;
  patient_first_name: string;
  patient_last_name: string;
  doctor_full_name?: string | null;
  clinic_address?: string | null;
}

export interface ReminderDecision {
  stage: ReminderStage;
}

const VET_OFFSET_MS = -4 * 60 * 60 * 1000;
const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;

function toVetParts(date: Date): { year: number; month: number; day: number; hour: number; minute: number } {
  const vet = new Date(date.getTime() + VET_OFFSET_MS);
  return {
    year: vet.getUTCFullYear(),
    month: vet.getUTCMonth() + 1,
    day: vet.getUTCDate(),
    hour: vet.getUTCHours(),
    minute: vet.getUTCMinutes(),
  };
}

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function isSameVetDay(a: Date, b: Date): boolean {
  const da = toVetParts(a);
  const db = toVetParts(b);
  return da.year === db.year && da.month === db.month && da.day === db.day;
}

export function isWithinReminderWindow(now: Date): boolean {
  const { hour } = toVetParts(now);
  return hour >= 8 && hour < 20;
}

export function decideAppointmentReminder(
  appointment: AppointmentReminderCandidate,
  now: Date
): ReminderDecision | null {
  if (!appointment.consent_whatsapp) return null;
  if (!appointment.patient_whatsapp || !String(appointment.patient_whatsapp).trim()) return null;
  if (!['scheduled', 'confirmed'].includes(appointment.status)) return null;
  if (!isWithinReminderWindow(now)) return null;

  const appointmentDate = appointment.appointment_date instanceof Date
    ? appointment.appointment_date
    : new Date(appointment.appointment_date);
  if (Number.isNaN(appointmentDate.getTime())) return null;

  const msUntil = appointmentDate.getTime() - now.getTime();
  if (msUntil <= 0) return null;

  // 48h: entre 24h y 72h antes, si no se envió
  if (!appointment.reminder_48h_sent && msUntil > DAY_MS && msUntil <= 3 * DAY_MS) {
    return { stage: 'reminder_48h' };
  }

  // 24h: entre 2h y 24h antes, si no se envió (y 48h ya se marcó o no aplica)
  if (!appointment.reminder_24h_sent && msUntil > 2 * HOUR_MS && msUntil <= DAY_MS) {
    // evitar saltarse 48h si aún estaba en ventana: ya no aplica porque msUntil <= 24h
    return { stage: 'reminder_24h' };
  }

  // Día de la cita: mismo día VET, antes de la cita, ventana >=2h antes para no enviar encima
  if (!appointment.reminder_day_sent && isSameVetDay(now, appointmentDate) && msUntil > 0 && msUntil <= 2 * HOUR_MS) {
    return { stage: 'reminder_day' };
  }

  return null;
}

export function buildReminderVariables(
  appointment: AppointmentReminderCandidate
): Record<string, string> {
  const date = appointment.appointment_date instanceof Date
    ? appointment.appointment_date
    : new Date(appointment.appointment_date);
  const vet = toVetParts(date);
  return {
    nombre: `${appointment.patient_first_name} ${appointment.patient_last_name}`.trim(),
    doctor: appointment.doctor_full_name?.trim() || 'el consultorio',
    fecha: `${pad2(vet.day)}/${pad2(vet.month)}/${vet.year}`,
    hora: `${pad2(vet.hour)}:${pad2(vet.minute)}`,
    direccion: appointment.clinic_address?.trim() || '',
    indicaciones_especialidad: '',
  };
}

export function reminderStageToFlag(stage: ReminderStage): 'confirmation_sent' | 'reminder_48h_sent' | 'reminder_24h_sent' | 'reminder_day_sent' {
  switch (stage) {
    case 'confirmation': return 'confirmation_sent';
    case 'reminder_48h': return 'reminder_48h_sent';
    case 'reminder_24h': return 'reminder_24h_sent';
    case 'reminder_day': return 'reminder_day_sent';
  }
}
