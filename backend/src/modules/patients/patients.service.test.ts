/**
 * Pruebas unitarias — consentimiento WhatsApp en pacientes (Task 5.4)
 */

import { PatientService } from './patients.service';
import { IPatientRepository } from './patients.repository.interface';
import { Patient } from './patients.types';

function makePatient(overrides: Partial<Patient> = {}): Patient {
  return {
    id: 'p1',
    cedula_type: 'V',
    cedula_number: '12345678',
    full_name: 'Ana Pérez',
    first_name: 'Ana',
    last_name: 'Pérez',
    birth_date: new Date('1990-01-01'),
    gender: 'F',
    consent_data_processing: true,
    consent_marketing: false,
    consent_whatsapp: false,
    created_at: new Date(),
    updated_at: new Date(),
    ...overrides,
  } as Patient;
}

describe('PatientService - consentimiento WhatsApp', () => {
  it('crea paciente con consent_whatsapp=false por defecto', async () => {
    const create = jest.fn().mockResolvedValue(makePatient({ consent_whatsapp: false }));
    const repo = {
      cedulaExists: jest.fn().mockResolvedValue(false),
      create,
    } as unknown as IPatientRepository;
    const service = new PatientService(repo);

    const result = await service.createPatient({
      cedula_type: 'V',
      cedula_number: '12345678',
      first_name: 'Ana',
      last_name: 'Pérez',
      birth_date: '1990-01-01',
      gender: 'F',
      consent_data_processing: true,
    });

    expect(result.error).toBeUndefined();
    expect(create).toHaveBeenCalledWith(expect.objectContaining({ consent_whatsapp: false }));
  });

  it('crea paciente respetando consent_whatsapp=true (opt-in explícito)', async () => {
    const create = jest.fn().mockResolvedValue(makePatient({ consent_whatsapp: true }));
    const repo = {
      cedulaExists: jest.fn().mockResolvedValue(false),
      create,
    } as unknown as IPatientRepository;
    const service = new PatientService(repo);

    const result = await service.createPatient({
      cedula_type: 'V',
      cedula_number: '12345678',
      first_name: 'Ana',
      last_name: 'Pérez',
      birth_date: '1990-01-01',
      gender: 'F',
      consent_data_processing: true,
      consent_whatsapp: true,
    });

    expect(result.error).toBeUndefined();
    expect(create).toHaveBeenCalledWith(expect.objectContaining({ consent_whatsapp: true }));
  });

  it('actualiza consent_whatsapp sin tocar otros campos', async () => {
    const existing = makePatient({ consent_whatsapp: true });
    const update = jest.fn().mockResolvedValue(makePatient({ consent_whatsapp: false }));
    const repo = {
      findById: jest.fn().mockResolvedValue(existing),
      update,
    } as unknown as IPatientRepository;
    const service = new PatientService(repo);

    const result = await service.updatePatient('p1', { consent_whatsapp: false });

    expect(result.error).toBeUndefined();
    expect(update).toHaveBeenCalledWith('p1', { consent_whatsapp: false });
    expect(result.patient?.consent_whatsapp).toBe(false);
  });
});
