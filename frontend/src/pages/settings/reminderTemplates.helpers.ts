export const REMINDER_STAGES = [
  { key: 'confirmation', label: 'Confirmación de cita', whatsappTemplate: 'appointment_confirmation' },
  { key: 'reminder_48h', label: 'Recordatorio 48h antes', whatsappTemplate: 'appointment_reminder_48h' },
  { key: 'reminder_24h', label: 'Recordatorio 24h antes', whatsappTemplate: 'appointment_reminder_24h' },
  { key: 'reminder_day', label: 'Recordatorio día de la cita', whatsappTemplate: 'appointment_reminder_day' },
] as const;

export type ReminderStageKey = typeof REMINDER_STAGES[number]['key'];

export const REMINDER_VARIABLES = [
  'nombre',
  'doctor',
  'fecha',
  'hora',
  'direccion',
  'indicaciones_especialidad',
] as const;

export interface ReminderTemplate {
  id: string;
  name: string;
  channel: 'whatsapp' | 'email';
  whatsapp_template_name?: string | null;
  subject?: string | null;
  body_template: string;
  variables: string[];
  specialty_id: string | null;
  reminder_stage: ReminderStageKey | null;
  is_active: boolean;
}

export const SAMPLE_REMINDER_VALUES: Record<string, string> = {
  nombre: 'Ana Pérez',
  doctor: 'Dr. Carlos López',
  fecha: '31/12/2026',
  hora: '09:00',
  direccion: 'Av. Principal, Caracas',
  indicaciones_especialidad: 'Traiga sus electrocardiogramas previos',
};

/** Renderiza la plantilla con valores de ejemplo para vista previa en vivo. */
export function previewReminderBody(
  body: string,
  values: Record<string, string> = SAMPLE_REMINDER_VALUES
): string {
  return body.replace(/\{\{\s*([a-zA-Z_][a-zA-Z0-9_]*)\s*\}\}/g, (full, key: string) =>
    values[key] !== undefined && values[key] !== '' ? values[key] : full
  );
}
