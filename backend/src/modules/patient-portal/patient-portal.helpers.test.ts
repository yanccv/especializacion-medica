/**
 * Pruebas TDD (RED) — Portal del paciente (Task 5.5)
 * Medical-System — Consultorio Médico Especializado (Venezuela)
 */

import {
  createPortalAccessToken,
  createPortalLoginRateLimiter,
  derivePortalSecret,
  normalizePortalConsentInput,
  normalizePortalLoginInput,
  verifyPortalAccessToken,
} from './patient-portal.helpers';

describe('normalizePortalLoginInput', () => {
  it('normaliza cédula y fecha de nacimiento válidas', () => {
    expect(
      normalizePortalLoginInput({
        cedula_type: 'v',
        cedula_number: '12.345.678',
        birth_date: '1990-01-15',
      })
    ).toEqual({ cedula_type: 'V', cedula_number: '12345678', birth_date: '1990-01-15' });

    expect(
      normalizePortalLoginInput({
        cedula_type: 'E',
        cedula_number: '8090123',
        birth_date: '1980-12-31',
      })
    ).toEqual({ cedula_type: 'E', cedula_number: '8090123', birth_date: '1980-12-31' });
  });

  it('rechaza tipo de cédula, número o fecha inválidos', () => {
    expect(() =>
      normalizePortalLoginInput({ cedula_type: 'X', cedula_number: '12345678', birth_date: '1990-01-15' })
    ).toThrow(/cédula/i);
    expect(() =>
      normalizePortalLoginInput({ cedula_type: 'V', cedula_number: '123', birth_date: '1990-01-15' })
    ).toThrow(/cédula/i);
    expect(() =>
      normalizePortalLoginInput({ cedula_type: 'V', cedula_number: '12345678', birth_date: '1990-02-31' })
    ).toThrow(/fecha/i);
    expect(() =>
      normalizePortalLoginInput({ cedula_type: 'V', cedula_number: '12345678', birth_date: '2090-01-01' })
    ).toThrow(/fecha/i);
  });
});

describe('portal access token', () => {
  const secret = derivePortalSecret('test-encryption-key');

  it('crea y verifica un token firmado para un paciente', () => {
    const token = createPortalAccessToken('patient-1', secret, 60_000, 1_000);
    expect(verifyPortalAccessToken(token, secret, 1_000)).toEqual({ patientId: 'patient-1' });
  });

  it('rechaza token expirado, manipulado o con otra clave', () => {
    const token = createPortalAccessToken('patient-1', secret, 60_000, 1_000);
    expect(verifyPortalAccessToken(token, secret, 61_001)).toBeNull();
    expect(verifyPortalAccessToken(`${token}x`, secret, 1_000)).toBeNull();
    expect(verifyPortalAccessToken(token, derivePortalSecret('other-key'), 1_000)).toBeNull();
  });

  it('deriva claves distintas para secretos distintos', () => {
    expect(derivePortalSecret('a')).not.toBe(derivePortalSecret('b'));
    expect(derivePortalSecret('a')).not.toBe('a');
  });
});

describe('normalizePortalConsentInput', () => {
  it('acepta solo cambios explícitos de consentimiento WhatsApp/marketing', () => {
    expect(normalizePortalConsentInput({ consent_whatsapp: false })).toEqual({ consent_whatsapp: false });
    expect(normalizePortalConsentInput({ consent_marketing: true })).toEqual({ consent_marketing: true });
    expect(
      normalizePortalConsentInput({ consent_whatsapp: true, consent_marketing: false })
    ).toEqual({ consent_whatsapp: true, consent_marketing: false });
  });

  it('rechaza valores no booleanos o consentimiento de datos personales', () => {
    expect(() => normalizePortalConsentInput({ consent_whatsapp: 'true' })).toThrow(/booleano/i);
    expect(() => normalizePortalConsentInput({ consent_data_processing: true })).toThrow(/no permitido/i);
    expect(() => normalizePortalConsentInput({})).toThrow(/consentimiento/i);
    expect(() => normalizePortalConsentInput({ patient_id: 'other' })).toThrow(/no permitido/i);
  });
});

describe('createPortalLoginRateLimiter', () => {
  it('permite intentos dentro del límite y bloquea al excederlo', () => {
    const limiter = createPortalLoginRateLimiter({ windowMs: 60_000, maxAttempts: 2 });
    expect(limiter('1.2.3.4:V-12345678', 1_000).allowed).toBe(true);
    expect(limiter('1.2.3.4:V-12345678', 2_000).allowed).toBe(true);
    const blocked = limiter('1.2.3.4:V-12345678', 3_000);
    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfterMs).toBeGreaterThan(0);
  });

  it('aísla claves distintas y se reinicia tras la ventana', () => {
    const limiter = createPortalLoginRateLimiter({ windowMs: 60_000, maxAttempts: 1 });
    limiter('1.2.3.4:V-12345678', 1_000);
    expect(limiter('1.2.3.4:V-12345678', 2_000).allowed).toBe(false);
    expect(limiter('5.6.7.8:V-87654321', 2_000).allowed).toBe(true);
    expect(limiter('1.2.3.4:V-12345678', 62_000).allowed).toBe(true);
  });
});
