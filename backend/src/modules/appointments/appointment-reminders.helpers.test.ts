/**
 * Pruebas TDD — Flujo automático de recordatorios de citas (Task 5.3)
 * Medical-System — Consultorio Médico Especializado (Venezuela)
 */

import {
  decideAppointmentReminder,
  buildReminderVariables,
  AppointmentReminderCandidate,
} from './appointment-reminders.helpers';

const base: AppointmentReminderCandidate = {
  id: 'apt-1',
  patient_id: 'pat-1',
  doctor_id: 'doc-1',
  specialty_id: 'spec-1',
  appointment_date: new Date('2026-12-31T13:00:00Z'), // 09:00 VET
  status: 'scheduled',
  reminder_48h_sent: false,
  reminder_24h_sent: false,
  confirmation_sent: true,
  reminder_day_sent: false,
  consent_whatsapp: true,
  patient_whatsapp: '+584121234567',
  patient_first_name: 'Ana',
  patient_last_name: 'Pérez',
  doctor_full_name: 'Dr. Carlos López',
  clinic_address: 'Av. Principal, Caracas',
};

describe('decideAppointmentReminder', () => {
  it('selecciona reminder_48h cuando faltan ~48h y no se ha enviado', () => {
    expect(decideAppointmentReminder(base, new Date('2026-12-29T13:00:00Z'))).toMatchObject({ stage: 'reminder_48h' });
  });

  it('selecciona reminder_24h cuando faltan ~24h y el de 48h ya salió', () => {
    expect(
      decideAppointmentReminder({ ...base, reminder_48h_sent: true }, new Date('2026-12-30T13:30:00Z'))
    ).toMatchObject({ stage: 'reminder_24h' });
  });

  it('selecciona reminder_day el mismo día antes de la cita dentro del horario permitido', () => {
    expect(
      decideAppointmentReminder(
        { ...base, reminder_48h_sent: true, reminder_24h_sent: true },
        new Date('2026-12-31T12:00:00Z') // 08:00 VET
      )
    ).toMatchObject({ stage: 'reminder_day' });
  });

  it('no envía fuera del horario 08:00-20:00 VET', () => {
    expect(decideAppointmentReminder(base, new Date('2026-12-29T10:00:00Z'))).toBeNull(); // 06:00 VET
    expect(decideAppointmentReminder(base, new Date('2026-12-30T00:30:00Z'))).toBeNull(); // 20:30 VET
  });

  it('no envía si no hay consentimiento WhatsApp o no hay destino', () => {
    expect(decideAppointmentReminder({ ...base, consent_whatsapp: false }, new Date('2026-12-29T13:00:00Z'))).toBeNull();
    expect(decideAppointmentReminder({ ...base, patient_whatsapp: null }, new Date('2026-12-29T13:00:00Z'))).toBeNull();
  });

  it('no envía para citas canceladas, completadas o ya pasadas', () => {
    expect(decideAppointmentReminder({ ...base, status: 'cancelled_patient' }, new Date('2026-12-29T13:00:00Z'))).toBeNull();
    expect(decideAppointmentReminder({ ...base, status: 'completed' }, new Date('2026-12-29T13:00:00Z'))).toBeNull();
    expect(decideAppointmentReminder(base, new Date('2026-12-31T13:30:00Z'))).toBeNull();
  });

  it('no envía dos veces la misma etapa', () => {
    expect(decideAppointmentReminder({ ...base, reminder_48h_sent: true }, new Date('2026-12-29T14:00:00Z'))).toBeNull();
  });
});

describe('buildReminderVariables', () => {
  it('construye variables logísticas sin datos clínicos', () => {
    expect(buildReminderVariables(base)).toEqual({
      nombre: 'Ana Pérez',
      doctor: 'Dr. Carlos López',
      fecha: '31/12/2026',
      hora: '09:00',
      direccion: 'Av. Principal, Caracas',
      indicaciones_especialidad: '',
    });
  });
});
