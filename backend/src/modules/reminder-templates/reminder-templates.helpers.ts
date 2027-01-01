/**
 * Helpers puros de plantillas de recordatorio según especialidad
 * Medical-System — Consultorio Médico Especializado (Venezuela)
 *
 * Principio SRP: validación, renderizado y resolución sin BD ni HTTP.
 * Regla de privacidad (spec §8.3): solo avisos generales, nunca datos clínicos
 * sensibles; por eso las variables corresponden exclusivamente a logística
 * de la cita y preparación no clínica.
 */

export const REMINDER_STAGES = ['confirmation', 'reminder_48h', 'reminder_24h', 'reminder_day'] as const;
export type ReminderStage = typeof REMINDER_STAGES[number];

export const REMINDER_CHANNELS = ['whatsapp', 'email'] as const;
export type ReminderChannel = typeof REMINDER_CHANNELS[number];

export const REMINDER_VARIABLES = [
  'nombre',
  'doctor',
  'fecha',
  'hora',
  'direccion',
  'indicaciones_especialidad',
] as const;

const STAGE_METADATA: Record<ReminderStage, { name: string; whatsappTemplate: string }> = {
  confirmation: {
    name: 'confirmacion_cita',
    whatsappTemplate: 'appointment_confirmation',
  },
  reminder_48h: {
    name: 'recordatorio_48h',
    whatsappTemplate: 'appointment_reminder_48h',
  },
  reminder_24h: {
    name: 'recordatorio_24h',
    whatsappTemplate: 'appointment_reminder_24h',
  },
  reminder_day: {
    name: 'recordatorio_dia_cita',
    whatsappTemplate: 'appointment_reminder_day',
  },
};

export interface ReminderTemplateRecord {
  id: string;
  name: string;
  channel: string;
  whatsapp_template_name?: string | null;
  subject?: string | null;
  body_template: string;
  variables: string[];
  specialty_id: string | null;
  reminder_stage: ReminderStage | null;
  is_active: boolean;
  created_at: Date;
  updated_at: Date;
}

export interface ReminderTemplateInput {
  specialty_id?: string | null;
  reminder_stage?: string;
  channel?: string;
  body_template?: string;
  subject?: string | null;
  is_active?: boolean;
}

export interface ReminderInput {
  specialty_id?: string | null;
  stage: ReminderStage;
  channel?: ReminderChannel;
  variables: Record<string, string | number | undefined | null>;
}

export interface NormalizedReminderTemplateInput {
  specialty_id: string;
  reminder_stage: ReminderStage;
  channel: ReminderChannel;
  name: string;
  whatsapp_template_name: string;
  subject: string | null;
  body_template: string;
  variables: string[];
  is_active: boolean;
}

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const PLACEHOLDER_PATTERN = /\{\{\s*([a-zA-Z_][a-zA-Z0-9_]*)\s*\}\}/g;

export function extractTemplateVariables(body: string): string[] {
  const found = new Set<string>();
  for (const match of body.matchAll(PLACEHOLDER_PATTERN)) {
    found.add(match[1]);
  }
  return Array.from(found);
}

export function normalizeReminderTemplateInput(
  input: ReminderTemplateInput
): NormalizedReminderTemplateInput {
  const specialtyId = String(input.specialty_id ?? '').trim();
  if (!UUID_PATTERN.test(specialtyId)) {
    throw new Error('La especialidad es requerida');
  }

  const stage = String(input.reminder_stage ?? '').trim();
  if (!REMINDER_STAGES.includes(stage as ReminderStage)) {
    throw new Error('Etapa de recordatorio no válida (confirmation, reminder_48h, reminder_24h, reminder_day)');
  }

  const channel = String(input.channel ?? 'whatsapp').trim().toLowerCase();
  if (!REMINDER_CHANNELS.includes(channel as ReminderChannel)) {
    throw new Error('Canal de recordatorio no válido (whatsapp, email)');
  }

  const body = String(input.body_template ?? '').trim();
  if (body.length === 0) {
    throw new Error('El cuerpo de la plantilla es requerido');
  }
  if (body.length > 1000) {
    throw new Error('El cuerpo de la plantilla no puede exceder 1000 caracteres');
  }

  const variables = extractTemplateVariables(body);
  const allowed = new Set<string>(REMINDER_VARIABLES);
  const invalid = variables.filter((v) => !allowed.has(v));
  if (invalid.length > 0) {
    throw new Error(`Variables no permitidas en recordatorios: ${invalid.join(', ')}`);
  }

  const meta = STAGE_METADATA[stage as ReminderStage];
  return {
    specialty_id: specialtyId,
    reminder_stage: stage as ReminderStage,
    channel: channel as ReminderChannel,
    name: meta.name,
    whatsapp_template_name: meta.whatsappTemplate,
    subject: input.subject ? String(input.subject).trim().slice(0, 200) : null,
    body_template: body,
    variables,
    is_active: input.is_active !== false,
  };
}

/** Sustituye variables conocidas; devuelve las variables que quedaron sin valor. */
export function renderReminderTemplate(
  body: string,
  values: Record<string, string | number | undefined | null>
): { body: string; missingVariables: string[] } {
  const missing = new Set<string>();
  const rendered = body.replace(PLACEHOLDER_PATTERN, (full, key: string) => {
    const value = values[key];
    if (value === undefined || value === null || String(value).trim() === '') {
      missing.add(key);
      return full;
    }
    return String(value);
  });
  return { body: rendered, missingVariables: Array.from(missing) };
}

/**
 * Prioriza la plantilla activa de la especialidad y cae a la genérica
 * (specialty_id = null) del mismo canal y etapa.
 */
export function resolveReminderTemplate(
  specialtyId: string | null,
  stage: ReminderStage,
  channel: ReminderChannel,
  templates: ReminderTemplateRecord[]
): ReminderTemplateRecord | null {
  const active = templates.filter((t) => t.is_active && t.reminder_stage === stage && t.channel === channel);
  return (
    active.find((t) => t.specialty_id === specialtyId) ??
    active.find((t) => t.specialty_id === null) ??
    null
  );
}
