import { PrescriptionService } from './prescriptions.service';
import { IPrescriptionRepository } from './prescriptions.repository.interface';
import { IMedicationRepository } from '../medications/medications.repository.interface';
import { IPrescriptionTypeRepository } from '../prescription-types/prescription-types.repository.interface';
import { IPatientRepository } from '../patients/patients.repository.interface';
import { Prescription, PrescriptionDetail } from './prescriptions.types';

describe('PrescriptionService', () => {
  let service: PrescriptionService;
  let repo: jest.Mocked<IPrescriptionRepository>;
  let medRepo: jest.Mocked<IMedicationRepository>;
  let typeRepo: jest.Mocked<IPrescriptionTypeRepository>;
  let patientRepo: jest.Mocked<Pick<IPatientRepository, 'findById'>>;

  const patientId = '11111111-1111-4111-8111-111111111111';
  const doctorId = '22222222-2222-4222-8222-222222222222';
  const consultationId = '33333333-3333-4333-8333-333333333333';
  const typeId = '44444444-4444-4444-8444-444444444444';
  const medId = '55555555-5555-4555-8555-555555555555';
  const medId2 = '66666666-6666-4666-8666-666666666666';

  const sample: Prescription = {
    id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
    consultation_id: consultationId,
    patient_id: patientId,
    doctor_id: doctorId,
    prescription_type_id: typeId,
    prescription_number: null,
    issue_date: new Date('2026-12-18T00:00:00Z'),
    valid_until: null,
    renewal_count: 0,
    max_renewals: 0,
    diagnosis_summary: 'Cefalea',
    instructions: 'Tomar con comida',
    signed: false,
    signed_at: null,
    digital_signature_hash: null,
    sent_email: false,
    sent_whatsapp: false,
    created_at: new Date('2026-12-18T00:00:00Z'),
    updated_at: new Date('2026-12-18T00:00:00Z'),
  };

  beforeEach(() => {
    repo = { list: jest.fn(), findById: jest.fn(), create: jest.fn(), renew: jest.fn(), markSent: jest.fn(), listMedicationHistory: jest.fn() };
    medRepo = { list: jest.fn(), findById: jest.fn(), create: jest.fn(), update: jest.fn(), deactivate: jest.fn() };
    typeRepo = { list: jest.fn(), findById: jest.fn(), findByCode: jest.fn() };
    patientRepo = { findById: jest.fn().mockResolvedValue({ id: patientId, allergies: null } as any) };
    service = new PrescriptionService(repo, medRepo, typeRepo, patientRepo);
  });

  it('crea receta con items y snapshot del medicamento', async () => {
    typeRepo.findById.mockResolvedValue({ id: typeId, name: 'Receta común', code: 'COMMON', requires_special_form: false, max_renewals: 0, is_active: true, created_at: new Date() });
    medRepo.findById.mockResolvedValue({ id: medId, dcn: 'Ibuprofeno', brand_name: 'Advil', concentration: '400 mg', pharmaceutical_form: 'cápsula', mpps_registration_number: null, is_controlled: false, controlled_schedule: null, is_active: true, created_at: new Date() });
    repo.create.mockImplementation(async (input) => ({
      ...sample,
      ...input,
      id: sample.id,
      issue_date: sample.issue_date,
      created_at: sample.created_at,
      updated_at: sample.updated_at,
      items: input.items.map((it, i) => ({ id: `item-${i}`, prescription_id: sample.id, created_at: sample.created_at, refills: it.refills ?? 0, ...it })),
    }) as any);

    const result = await service.create({
      consultation_id: consultationId,
      patient_id: patientId,
      doctor_id: doctorId,
      prescription_type_id: typeId,
      diagnosis_summary: 'Cefalea',
      instructions: 'Tomar con comida',
      items: [{ medication_id: medId, dosage: '1 cápsula', route: 'oral', frequency: 'c/8h', duration_days: 5, quantity: 15 }],
    });

    expect(result.error).toBeUndefined();
    expect(repo.create).toHaveBeenCalled();
    const arg = (repo.create as jest.Mock).mock.calls[0][0];
    expect(arg.items[0].medication_name).toBe('Ibuprofeno');
    expect(arg.items[0].dcn).toBe('Ibuprofeno');
  });

  it('rechaza receta sin items', async () => {
    typeRepo.findById.mockResolvedValue({ id: typeId, name: 'Receta común', code: 'COMMON', requires_special_form: false, max_renewals: 0, is_active: true, created_at: new Date() });
    const result = await service.create({ consultation_id: consultationId, patient_id: patientId, doctor_id: doctorId, prescription_type_id: typeId, items: [] } as any);
    expect(result.error).toMatch(/item|medicamento/i);
    expect(repo.create).not.toHaveBeenCalled();
  });

  it('rechaza tipo de receta inexistente', async () => {
    typeRepo.findById.mockResolvedValue(null);
    const result = await service.create({ consultation_id: consultationId, patient_id: patientId, doctor_id: doctorId, prescription_type_id: typeId, items: [{ medication_id: medId, dosage: '1', route: 'oral', frequency: 'c/8h', duration_days: 1, quantity: 1 }] });
    expect(result.error).toMatch(/tipo de receta/i);
  });

  it('rechaza medicamento inexistente', async () => {
    typeRepo.findById.mockResolvedValue({ id: typeId, name: 'Receta común', code: 'COMMON', requires_special_form: false, max_renewals: 0, is_active: true, created_at: new Date() });
    medRepo.findById.mockResolvedValue(null);
    const result = await service.create({ consultation_id: consultationId, patient_id: patientId, doctor_id: doctorId, prescription_type_id: typeId, items: [{ medication_id: medId, dosage: '1', route: 'oral', frequency: 'c/8h', duration_days: 1, quantity: 1 }] });
    expect(result.error).toMatch(/medicamento/i);
    expect(repo.create).not.toHaveBeenCalled();
  });

  it('rechaza ids inválidos', async () => {
    const result = await service.create({ consultation_id: 'bad', patient_id: patientId, doctor_id: doctorId, prescription_type_id: typeId, items: [{ medication_id: medId, dosage: '1', route: 'oral', frequency: 'c/8h', duration_days: 1, quantity: 1 }] } as any);
    expect(result.error).toMatch(/inválido/i);
  });

  it('lista por paciente', async () => {
    repo.list.mockResolvedValue({ prescriptions: [sample], total: 1 });
    const result = await service.list({ patient_id: patientId, limit: 10, offset: 0 });
    expect(repo.list).toHaveBeenCalledWith({ patient_id: patientId, consultation_id: undefined, limit: 10, offset: 0 });
    expect(result.total).toBe(1);
  });

  it('obtiene detalle por id', async () => {
    const detail: PrescriptionDetail = { ...sample, items: [] };
    repo.findById.mockResolvedValue(detail);
    const result = await service.getById(sample.id);
    expect(result.prescription?.id).toBe(sample.id);
  });

  it('retorna error si detalle no existe', async () => {
    repo.findById.mockResolvedValue(null);
    const result = await service.getById(sample.id);
    expect(result.error).toMatch(/no encontrada/i);
  });

  const prepareValidCatalog = () => {
    typeRepo.findById.mockResolvedValue({ id: typeId, name: 'Receta común', code: 'COMMON', requires_special_form: false, max_renewals: 0, is_active: true, created_at: new Date() });
    repo.create.mockImplementation(async (input) => ({
      ...sample,
      ...input,
      items: input.items.map((it: any, i: number) => ({ id: `item-${i}`, prescription_id: sample.id, created_at: sample.created_at, ...it })),
    }) as any);
  };

  it('bloquea la receta cuando el paciente es alérgico al medicamento', async () => {
    prepareValidCatalog();
    patientRepo.findById.mockResolvedValue({ id: patientId, allergies: 'Ibuprofeno' } as any);
    medRepo.findById.mockResolvedValue({ id: medId, dcn: 'Ibuprofeno', brand_name: 'Advil', is_active: true } as any);

    const result = await service.create({
      patient_id: patientId,
      doctor_id: doctorId,
      prescription_type_id: typeId,
      items: [{ medication_id: medId, dosage: '1 cápsula', route: 'oral', frequency: 'c/8h' }],
    });

    expect(result.error).toMatch(/alerg/i);
    expect(result.alerts?.[0]).toEqual(expect.objectContaining({ type: 'allergy', severity: 'contraindicated' }));
    expect(repo.create).not.toHaveBeenCalled();
  });

  it('advierte interacciones pero permite emitir la receta', async () => {
    prepareValidCatalog();
    medRepo.findById.mockImplementation(async (id: string) => ({
      id,
      dcn: id === medId ? 'Ibuprofeno' : 'Losartán',
      brand_name: null,
      is_active: true,
    } as any));

    const result = await service.create({
      patient_id: patientId,
      doctor_id: doctorId,
      prescription_type_id: typeId,
      items: [
        { medication_id: medId, dosage: '1 cápsula', route: 'oral', frequency: 'c/8h' },
        { medication_id: medId2, dosage: '1 tableta', route: 'oral', frequency: 'c/24h' },
      ],
    });

    expect(result.error).toBeUndefined();
    expect(result.prescription?.items).toHaveLength(2);
    expect(result.alerts).toEqual([
      expect.objectContaining({ type: 'interaction', severity: 'warning' }),
    ]);
    expect(repo.create).toHaveBeenCalledTimes(1);
  });

  it('rechaza la receta si el paciente no existe', async () => {
    prepareValidCatalog();
    patientRepo.findById.mockResolvedValue(null);
    medRepo.findById.mockResolvedValue({ id: medId, dcn: 'Ibuprofeno', is_active: true } as any);

    const result = await service.create({
      patient_id: patientId,
      doctor_id: doctorId,
      prescription_type_id: typeId,
      items: [{ medication_id: medId, dosage: '1', route: 'oral', frequency: 'c/8h' }],
    });

    expect(result.error).toMatch(/paciente/i);
    expect(repo.create).not.toHaveBeenCalled();
  });

  it('devuelve historial de medicación por paciente', async () => {
    repo.listMedicationHistory.mockResolvedValue({
      items: [{
        prescription_id: sample.id,
        prescription_number: 'RX-1',
        issue_date: sample.issue_date,
        doctor_id: doctorId,
        diagnosis_summary: 'Cefalea',
        medication_id: medId,
        medication_name: 'Ibuprofeno',
        dcn: 'Ibuprofeno',
        dosage: '1 cápsula',
        route: 'oral',
        frequency: 'c/8h',
        duration_days: 5,
        quantity: 15,
        instructions: null,
      }],
      total: 1,
    });

    const result = await service.getMedicationHistory(patientId, { limit: 20, offset: 0 });

    expect(result.error).toBeUndefined();
    expect(repo.listMedicationHistory).toHaveBeenCalledWith(patientId, 20, 0);
    expect(result.history?.total).toBe(1);
    expect(result.history?.items[0].medication_name).toBe('Ibuprofeno');
  });

  it('rechaza historial con patient_id inválido', async () => {
    const result = await service.getMedicationHistory('bad-id', {});
    expect(result.error).toMatch(/inválido/i);
  });
});
