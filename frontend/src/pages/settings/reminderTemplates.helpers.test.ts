import { describe, it, expect } from 'vitest';
import { previewReminderBody, REMINDER_STAGES, REMINDER_VARIABLES } from './reminderTemplates.helpers';

describe('previewReminderBody', () => {
  it('sustituye las variables de ejemplo y conserva las desconocidas', () => {
    expect(
      previewReminderBody('Hola {{nombre}}, su cita con {{doctor}} el {{fecha}} a las {{hora}}. {{otra}}')
    ).toBe('Hola Ana Pérez, su cita con Dr. Carlos López el 31/12/2026 a las 09:00. {{otra}}');
  });

  it('permite valores personalizados', () => {
    expect(previewReminderBody('Hola {{nombre}}', { nombre: 'Luis' })).toBe('Hola Luis');
  });

  it('expone las cuatro etapas y solo variables logísticas', () => {
    expect(REMINDER_STAGES.map((s) => s.key)).toEqual(['confirmation', 'reminder_48h', 'reminder_24h', 'reminder_day']);
    expect(REMINDER_VARIABLES).toContain('indicaciones_especialidad');
    expect(REMINDER_VARIABLES).not.toContain('diagnostico');
  });
});
