/**
 * Pruebas unitarias TDD (RED) — Servicio del portal del paciente (Task 5.5)
 * Medical-System — Consultorio Médico Especializado (Venezuela)
 */

import { PatientPortalService } from './patient-portal.service';
import { IPatientPortalRepository } from './patient-portal.repository.interface';
import { derivePortalSecret, verifyPortalAccessToken } from './patient-portal.helpers';

function makeRepository(overrides: Partial<IPatientPortalRepository> = {}): IPatientPortalRepository {
  return {
    findPatientByCredentials: jest.fn().mockResolvedValue(null),
    getProfile: jest.fn().mockResolvedValue(null),
    listAppointments: jest.fn().mockResolvedValue([]),
    listPrescriptions: jest.fn().mockResolvedValue([]),
    findPrescriptionForPatient: jest.fn().mockResolvedValue(null),
    listInvoices: jest.fn().mockResolvedValue([]),
    findInvoiceForPatient: jest.fn().mockResolvedValue(null),
    updateConsents: jest.fn().mockResolvedValue(null),
    recordConsentEvent: jest.fn().mockResolvedValue(undefined),
    ...overrides,
  } as IPatientPortalRepository;
}

describe('PatientPortalService', () => {
  const rawSecret = 'test-encryption-key';
  const secret = derivePortalSecret(rawSecret);
  const validCredentials = {
    cedula_type: 'V',
    cedula_number: '12345678',
    birth_date: '1990-01-15',
  };
  const foundPatient = {
    id: '11111111-1111-4111-8111-111111111111',
    cedula: 'V-12345678',
    full_name: 'Ana Pérez',
    first_name: 'Ana',
    last_name: 'Pérez',
    birth_date: '1990-01-15',
  };

  it('autentica por cédula + fecha de nacimiento y emite token vinculado al paciente', async () => {
    const findPatientByCredentials = jest.fn().mockResolvedValue(foundPatient);
    const audit = jest.fn();
    const repo = makeRepository({ findPatientByCredentials });
    const service = new PatientPortalService(repo, { secret: rawSecret, audit });

    const result = await service.login(validCredentials, '127.0.0.1');

    expect(findPatientByCredentials).toHaveBeenCalledWith({
      cedula_type: 'V',
      cedula_number: '12345678',
      birth_date: '1990-01-15',
    });
    expect(result.patient).toEqual({
      id: foundPatient.id,
      full_name: 'Ana Pérez',
      cedula: 'V-12345678',
    });
    expect(result.expires_in).toBe(1800);
    expect(verifyPortalAccessToken(result.access_token, secret)).toEqual({ patientId: foundPatient.id });
    expect(audit).toHaveBeenCalledWith(
      expect.objectContaining({
        action: 'PATIENT_PORTAL_LOGIN',
        recordId: foundPatient.id,
      })
    );
  });

  it('rechaza credenciales inválidas con mensaje genérico y registra el fallo', async () => {
    const audit = jest.fn();
    const service = new PatientPortalService(makeRepository(), { secret: rawSecret, audit });

    await expect(service.login(validCredentials, '127.0.0.1')).rejects.toThrow(
      /cédula o fecha de nacimiento inválidos/i
    );
    expect(audit).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'PATIENT_PORTAL_LOGIN_FAILED' })
    );
  });

  it('verifica tokens y devuelve null ante token inválido o expirado', () => {
    const service = new PatientPortalService(makeRepository(), { secret: rawSecret, now: () => 1_000 });
    const token = service.createTokenForPatient(foundPatient.id);
    expect(service.verifyToken(token)).toBe(foundPatient.id);
    expect(service.verifyToken('token-invalido')).toBeNull();

    let clock = 1_000;
    const shortLivedService = new PatientPortalService(makeRepository(), {
      secret: rawSecret,
      tokenTtlMs: 1_000,
      now: () => clock,
    });
    const shortLivedToken = shortLivedService.createTokenForPatient(foundPatient.id);
    clock = 2_001;
    expect(shortLivedService.verifyToken(shortLivedToken)).toBeNull();
  });

  it('siempre consulta datos acotados al patientId del token', async () => {
    const listAppointments = jest.fn().mockResolvedValue([]);
    const listPrescriptions = jest.fn().mockResolvedValue([]);
    const listInvoices = jest.fn().mockResolvedValue([]);
    const service = new PatientPortalService(
      makeRepository({ listAppointments, listPrescriptions, listInvoices }),
      { secret: rawSecret }
    );

    await service.listAppointments(foundPatient.id, { scope: 'upcoming', limit: 10, offset: 0 });
    await service.listPrescriptions(foundPatient.id, { limit: 20, offset: 5 });
    await service.listInvoices(foundPatient.id, { limit: 15, offset: 2 });

    expect(listAppointments).toHaveBeenCalledWith(foundPatient.id, {
      scope: 'upcoming',
      limit: 10,
      offset: 0,
    });
    expect(listPrescriptions).toHaveBeenCalledWith(foundPatient.id, { limit: 20, offset: 5 });
    expect(listInvoices).toHaveBeenCalledWith(foundPatient.id, { limit: 15, offset: 2 });
  });

  it('devuelve null al solicitar receta o factura de otro paciente', async () => {
    const service = new PatientPortalService(makeRepository(), { secret: rawSecret });

    expect(await service.getPrescription(foundPatient.id, 'presc-1')).toBeNull();
    expect(await service.getInvoice(foundPatient.id, 'inv-1')).toBeNull();
  });

  it('permite actualizar solo consentimientos WhatsApp y marketing, registrando el cambio', async () => {
    const audit = jest.fn();
    const updateConsents = jest.fn().mockResolvedValue({
      consent_whatsapp: false,
      consent_marketing: true,
      consent_data_processing: true,
    });
    const recordConsentEvent = jest.fn().mockResolvedValue(undefined);
    const service = new PatientPortalService(
      makeRepository({ updateConsents, recordConsentEvent }),
      { secret: rawSecret, audit }
    );

    const result = await service.updateConsents(
      foundPatient.id,
      { consent_whatsapp: false, consent_marketing: true },
      { userAgent: 'TestAgent' }
    );

    expect(updateConsents).toHaveBeenCalledWith(foundPatient.id, {
      consent_whatsapp: false,
      consent_marketing: true,
    });
    expect(result?.consent_whatsapp).toBe(false);
    expect(recordConsentEvent).toHaveBeenCalledTimes(2);
    expect(audit).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'PATIENT_PORTAL_UPDATE_CONSENTS', recordId: foundPatient.id })
    );
  });

  it('rechaza intentos de modificar consent_data_processing desde el portal', async () => {
    const service = new PatientPortalService(makeRepository(), { secret: rawSecret });

    await expect(
      service.updateConsents(foundPatient.id, { consent_data_processing: false })
    ).rejects.toThrow(/no permitido/i);
  });
});
