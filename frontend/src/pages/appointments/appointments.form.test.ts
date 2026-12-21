import { describe, expect, it } from 'vitest';
import { emptyAppointmentForm, toAppointmentPayload, validateAppointmentForm } from './appointments.form';

describe('appointments.form', () => {
  it('construye payload con ISO date y opcionales omitidos', () => {
    const payload = toAppointmentPayload({
      ...emptyAppointmentForm('doctor-1'),
      patient_id: 'patient-1',
      doctor_id: 'doctor-1',
      appointment_date: '2026-12-21T10:30',
      duration_min: '30',
      type: 'first_visit',
      reason: '  Dolor  ',
      notes: '',
      price: '50',
      currency: 'USD',
    });

    expect(payload.patient_id).toBe('patient-1');
    expect(payload.doctor_id).toBe('doctor-1');
    expect(payload.duration_min).toBe(30);
    expect(payload.price).toBe(50);
    expect(payload.reason).toBe('Dolor');
    expect(payload.notes).toBeUndefined();
    expect(payload.appointment_date).toMatch(/^\d{4}-\d{2}-\d{2}T/);
  });

  it('valida campos requeridos', () => {
    const errors = validateAppointmentForm(emptyAppointmentForm(), new Date('2026-12-20T12:00:00Z'));
    expect(errors.patient_id).toBeTruthy();
    expect(errors.doctor_id).toBeTruthy();
    expect(errors.appointment_date).toBeTruthy();
    expect(errors.price).toBeTruthy();
  });

  it('rechaza fecha pasada y duración inválida', () => {
    const errors = validateAppointmentForm({
      ...emptyAppointmentForm('doctor-1'),
      patient_id: 'p1',
      doctor_id: 'd1',
      appointment_date: '2020-01-01T09:00',
      duration_min: '0',
      price: '10',
    }, new Date('2026-12-20T12:00:00Z'));
    expect(errors.appointment_date).toMatch(/futuro/i);
    expect(errors.duration_min).toMatch(/duración/i);
  });
});
