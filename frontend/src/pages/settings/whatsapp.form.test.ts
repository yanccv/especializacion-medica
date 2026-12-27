import { describe, it, expect } from 'vitest';
import {
  emptyWhatsAppForm,
  validateWhatsAppForm,
  normalizeWhatsAppPhone,
  validateWhatsAppTestForm,
} from './whatsapp.form';

describe('validateWhatsAppForm', () => {
  it('acepta la configuración por defecto en modo mock', () => {
    expect(validateWhatsAppForm(emptyWhatsAppForm())).toEqual({});
  });

  it('exige credenciales de Meta y HTTPS en modo live', () => {
    const form = emptyWhatsAppForm();
    form.mode = 'live';
    form.apiUrl = 'http://inseguro.example.com';
    const errors = validateWhatsAppForm(form);
    expect(errors.apiUrl).toBeDefined();
    expect(errors.phoneNumberId).toBeDefined();
    expect(errors.accessToken).toBeDefined();
    expect(errors.verifyToken).toBeDefined();
  });

  it('acepta modo live con credenciales completas', () => {
    const form = emptyWhatsAppForm();
    form.mode = 'live';
    form.phoneNumberId = '123456789';
    form.accessToken = 'EAAG-token-largo-de-meta';
    form.verifyToken = 'verify-token';
    expect(validateWhatsAppForm(form)).toEqual({});
  });

  it('rechaza idioma inválido y verify token corto', () => {
    const form = emptyWhatsAppForm();
    form.defaultLanguage = 'espanol';
    form.verifyToken = 'abc';
    const errors = validateWhatsAppForm(form);
    expect(errors.defaultLanguage).toBeDefined();
    expect(errors.verifyToken).toBeDefined();
  });
});

describe('validación del mensaje de prueba', () => {
  it('normaliza números venezolanos a E.164', () => {
    expect(normalizeWhatsAppPhone('0412-1234567')).toBe('584121234567');
    expect(normalizeWhatsAppPhone('+58 412 1234567')).toBe('584121234567');
    expect(normalizeWhatsAppPhone('123')).toBeNull();
  });

  it('valida destinatario y cuerpo del mensaje de prueba', () => {
    expect(validateWhatsAppTestForm({ to: '04121234567', body: 'Hola' })).toEqual({});
    expect(validateWhatsAppTestForm({ to: 'abc', body: '' })).toEqual({
      to: expect.any(String),
      body: expect.any(String),
    });
  });
});
