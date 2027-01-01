/**
 * Pruebas TDD — Plantillas de recordatorio según especialidad
 * Medical-System — Consultorio Médico Especializado (Venezuela)
 */

import {
  normalizeReminderTemplateInput,
  renderReminderTemplate,
  resolveReminderTemplate,
  ReminderTemplateRecord,
} from './reminder-templates.helpers';

describe('normalizeReminderTemplateInput', () => {
  it('normaliza etapa, canal y variables declaradas', () => {
    expect(
      normalizeReminderTemplateInput({
        specialty_id: '11111111-1111-4111-8111-111111111111',
        reminder_stage: 'reminder_48h',
        channel: 'whatsapp',
        body_template: 'Hola {{nombre}}, su cita con {{doctor}} es el {{fecha}} a las {{hora}}.',
      })
    ).toEqual({
      specialty_id: '11111111-1111-4111-8111-111111111111',
      reminder_stage: 'reminder_48h',
      channel: 'whatsapp',
      name: 'recordatorio_48h',
      whatsapp_template_name: 'appointment_reminder_48h',
      subject: null,
      body_template: 'Hola {{nombre}}, su cita con {{doctor}} es el {{fecha}} a las {{hora}}.',
      variables: ['nombre', 'doctor', 'fecha', 'hora'],
      is_active: true,
    });
  });

  it('rechaza etapas, canales o variables no soportadas', () => {
    const specialty_id = '11111111-1111-4111-8111-111111111111';
    expect(() =>
      normalizeReminderTemplateInput({ specialty_id, reminder_stage: 'invalid', channel: 'whatsapp', body_template: 'Hola' })
    ).toThrow(/Etapa/);
    expect(() =>
      normalizeReminderTemplateInput({ specialty_id, reminder_stage: 'reminder_24h', channel: 'sms', body_template: 'Hola' })
    ).toThrow(/Canal/);
    expect(() =>
      normalizeReminderTemplateInput({ specialty_id, reminder_stage: 'reminder_24h', channel: 'whatsapp', body_template: 'Hola {{diagnostico}}' })
    ).toThrow(/Variables/);
  });

  it('rechaza cuerpo vacío o sin especialidad', () => {
    expect(() =>
      normalizeReminderTemplateInput({
        specialty_id: '11111111-1111-4111-8111-111111111111',
        reminder_stage: 'reminder_24h',
        channel: 'whatsapp',
        body_template: '   ',
      })
    ).toThrow(/cuerpo/);
    expect(() =>
      normalizeReminderTemplateInput({ reminder_stage: 'reminder_24h', channel: 'whatsapp', body_template: 'Hola' })
    ).toThrow(/especialidad/);
  });

  it('acepta la etapa reminder_day para el mismo día de la cita', () => {
    expect(
      normalizeReminderTemplateInput({
        specialty_id: '11111111-1111-4111-8111-111111111111',
        reminder_stage: 'reminder_day',
        channel: 'whatsapp',
        body_template: 'Hoy tiene su cita a las {{hora}}.',
      }).reminder_stage
    ).toBe('reminder_day');
  });
});
