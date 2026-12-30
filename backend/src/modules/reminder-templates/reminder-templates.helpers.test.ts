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
});

describe('renderReminderTemplate', () => {
  it('sustituye todas las variables conocidas', () => {
    expect(
      renderReminderTemplate('Hola {{nombre}}, cita con {{doctor}} el {{fecha}} a las {{hora}}.', {
        nombre: 'Ana',
        doctor: 'Dr. López',
        fecha: '2026-12-31',
        hora: '09:00',
      }).body
    ).toBe('Hola Ana, cita con Dr. López el 2026-12-31 a las 09:00.');
  });

  it('reporta variables sin valor en lugar de dejar marcadores vacíos', () => {
    const rendered = renderReminderTemplate('Hola {{nombre}}, {{direccion}}', { nombre: 'Ana' });
    expect(rendered.missingVariables).toEqual(['direccion']);
    expect(rendered.body).toContain('{{direccion}}');
  });
});

describe('resolveReminderTemplate', () => {
  const templates: ReminderTemplateRecord[] = [
    {
      id: 'tpl-generic',
      name: 'recordatorio_48h',
      channel: 'whatsapp',
      whatsapp_template_name: 'appointment_reminder_48h',
      subject: null,
      body_template: 'Recordatorio genérico {{hora}}',
      variables: ['hora'],
      specialty_id: null,
      reminder_stage: 'reminder_48h',
      is_active: true,
      created_at: new Date(),
      updated_at: new Date(),
    },
    {
      id: 'tpl-car',
      name: 'recordatorio_48h',
      channel: 'whatsapp',
      whatsapp_template_name: 'appointment_reminder_48h',
      subject: null,
      body_template: 'Cita de cardiología {{hora}}. Traiga sus electrocardiogramas previos.',
      variables: ['hora'],
      specialty_id: '22222222-2222-4222-8222-222222222222',
      reminder_stage: 'reminder_48h',
      is_active: true,
      created_at: new Date(),
      updated_at: new Date(),
    },
  ];

  it('prefiere la plantilla de la especialidad sobre la genérica', () => {
    const resolved = resolveReminderTemplate(
      '22222222-2222-4222-8222-222222222222',
      'reminder_48h',
      'whatsapp',
      templates
    );
    expect(resolved?.id).toBe('tpl-car');
  });

  it('cae a la plantilla genérica si la especialidad no tiene propia', () => {
    const resolved = resolveReminderTemplate(
      '33333333-3333-4333-8333-333333333333',
      'reminder_48h',
      'whatsapp',
      templates
    );
    expect(resolved?.id).toBe('tpl-generic');
  });
});
