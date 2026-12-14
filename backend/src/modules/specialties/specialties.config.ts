/**
 * Normalización de la configuración base de una especialidad
 * Medical-System — Consultorio Médico Especializado (Venezuela)
 *
 * Función pura (SRP): el catálogo puede venir de migraciones antiguas
 * sin todas las claves del JSONB `specialties.config`.
 */

import { SpecialtyConfig } from './specialties.types';

const EMPTY_REMINDERS: SpecialtyConfig['reminder_messages'] = {
  confirmation: '',
  reminder_48h: '',
  reminder_24h: '',
};

export function normalizeSpecialtyConfig(raw: any): SpecialtyConfig {
  const source = raw && typeof raw === 'object' ? raw : {};
  return {
    fields: Array.isArray(source.fields) ? source.fields : [],
    vital_signs: Array.isArray(source.vital_signs) ? source.vital_signs : [],
    icd10_frequent: Array.isArray(source.icd10_frequent) ? source.icd10_frequent : [],
    handles_controlled:
      typeof source.handles_controlled === 'boolean'
        ? source.handles_controlled
        : false,
    default_fee:
      typeof source.default_fee === 'number' && Number.isFinite(source.default_fee)
        ? source.default_fee
        : 0,
    reminder_messages: { ...EMPTY_REMINDERS, ...(source.reminder_messages ?? {}) },
  };
}
