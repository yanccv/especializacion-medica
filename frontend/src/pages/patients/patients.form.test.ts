import { describe, expect, it } from 'vitest';
import {
  emptyPatientForm,
  toPatientFormValues,
  toPatientPayload,
  validatePatientForm,
} from './patients.form';
import { Patient } from '@/types';

const validForm = () => ({
  ...emptyPatientForm(),
  cedula_number: '12345678',
  first_name: '  Ana  ',
  last_name: ' Pérez ',
  birth_date: '1990-05-10',
  email: 'ana@example.com',
  allergies: ' Ibuprofeno ',
  consent_data_processing: true,
});

describe('patients.form', () => {
  it('inicia con cédula V, sin consentimientos y valores vacíos', () => {
    const form = emptyPatientForm();
    expect(form.cedula_type).toBe('V');
    expect(form.cedula_number).toBe('');
    expect(form.consent_data_processing).toBe(false);
  });

  it('recorta espacios y convierte opcionales vacíos en undefined al construir el payload', () => {
    const payload = toPatientPayload(validForm());

    expect(payload).toMatchObject({
      cedula_type: 'V',
      cedula_number: '12345678',
      first_name: 'Ana',
      last_name: 'Pérez',
      birth_date: '1990-05-10',
      email: 'ana@example.com',
      allergies: 'Ibuprofeno',
      consent_data_processing: true,
    });
    expect(payload.phone).toBeUndefined();
    expect(payload.ivss_number).toBeUndefined();
  });

  it('mapea un paciente existente al formulario (fecha ISO -> input date)', () => {
    const patient = {
      id: 'p1',
      cedula_type: 'E',
      cedula_number: '987654',
      cedula: 'E-987654',
      first_name: 'Luis',
      last_name: 'Gómez',
      full_name: 'Luis Gómez',
      birth_date: '1985-03-02T00:00:00.000Z',
      consent_data_processing: true,
      consent_marketing: false,
      consent_whatsapp: true,
      created_at: '',
      updated_at: '',
    } as Patient;

    expect(toPatientFormValues(patient)).toMatchObject({
      cedula_type: 'E',
      cedula_number: '987654',
      first_name: 'Luis',
      birth_date: '1985-03-02',
      consent_data_processing: true,
      consent_whatsapp: true,
    });
  });

  it('no devuelve errores para un formulario válido', () => {
    expect(validatePatientForm(validForm())).toEqual({});
  });

  it('exige cédula numérica, nombres, fecha y consentimiento de datos', () => {
    const errors = validatePatientForm({
      ...emptyPatientForm(),
      cedula_number: 'abc',
      birth_date: '2099-01-01',
    });

    expect(errors).toEqual({
      cedula_number: expect.any(String),
      first_name: expect.any(String),
      last_name: expect.any(String),
      birth_date: expect.any(String),
      consent_data_processing: expect.any(String),
    });
  });

  it('valida el formato de correo cuando se proporciona', () => {
    const errors = validatePatientForm({ ...validForm(), email: 'correo-invalido' });
    expect(errors.email).toMatch(/correo/i);
  });
});
