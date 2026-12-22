import { PrescriptionService } from './prescriptions.service';
import { IPrescriptionRepository } from './prescriptions.repository.interface';
import { IMedicationRepository } from '../medications/medications.repository.interface';
import { IPrescriptionTypeRepository } from '../prescription-types/prescription-types.repository.interface';
import { IPatientRepository } from '../patients/patients.repository.interface';
import { formatControlledPrescriptionNumber } from './prescriptions.numbering';
import { Prescription, PrescriptionDetail } from './prescriptions.types';

describe('Recetas controladas (Task 3.5)', () => {
  let service: PrescriptionService;
  let repo: jest.Mocked<IPrescriptionRepository>;
  let medRepo: jest.Mocked<IMedicationRepository>;
  let typeRepo: jest.Mocked<IPrescriptionTypeRepository>;
  let patientRepo: jest.Mocked<Pick<IPatientRepository, 'findById'>>;

  const patientId = '11111111-1111-4111-8111-111111111111';
  const doctorId = '22222222-2222-4222-8222-222222222222';
  const typeId = '44444444-4444-4444-8444-444444444444';
  const medId = '55555555-5555-4555-8555-555555555555';

  const base: Prescription = {
    id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
    consultation_id: null,
    patient_id: patientId,
    doctor_id: doctorId,
    prescription_type_id: typeId,
    prescription_number: 'RX-P-2026-000001',
    issue_date: new Date('2026-12-19T00:00:00Z'),
    valid_until: null,
    renewal_count: 0,
    max_renewals: 2,
    diagnosis_summary: 'Ansiedad',
    instructions: 'Tomar según indicación',
    signed: true,
    signed_at: new Date('2026-12-19T00:00:00Z'),
    digital_signature_hash: 'hash',
    sent_email: false,
    sent_whatsapp: false,
    created_at: new Date('2026-12-19T00:00:00Z'),
    updated_at: new Date('2026-12-19T00:00:00Z'),
  };

  const type = (code: string, requiresSpecialForm: boolean, maxRenewals: number) => ({
    id: typeId,
    name: code,
    code,
    requires_special_form: requiresSpecialForm,
    max_renewals: maxRenewals,
    is_active: true,
    created_at: new Date(),
  });

  const medication = (isControlled: boolean) => ({
    id: medId,
    dcn: 'Alprazolam',
    brand_name: null,
    concentration: '0.5 mg',
    pharmaceutical_form: 'tableta',
    mpps_registration_number: null,
    is_controlled: isControlled,
    controlled_schedule: isControlled ? 'Psicotrópico' : null,
    is_active: true,
    created_at: new Date(),
  });

  const item = () => ({
    medication_id: medId,
    dosage: '1 tableta',
    route: 'oral',
    frequency: 'c/12h',
    duration_days: 10,
    quantity: 20,
  });

  const create = (overrides: Record<string, unknown> = {}) =>
    service.create({
      patient_id: patientId,
      doctor_id: doctorId,
      prescription_type_id: typeId,
      items: [item()],
      ...overrides,
    } as any);

  beforeEach(() => {
    repo = { list: jest.fn(), findById: jest.fn(), create: jest.fn(), renew: jest.fn(), markSent: jest.fn(), listMedicationHistory: jest.fn() } as any;
    medRepo = { list: jest.fn(), findById: jest.fn(), create: jest.fn(), update: jest.fn(), deactivate: jest.fn() };
    typeRepo = { list: jest.fn(), findById: jest.fn(), findByCode: jest.fn() };
    patientRepo = { findById: jest.fn().mockResolvedValue({ id: patientId, allergies: null } as any) };
    service = new PrescriptionService(repo, medRepo, typeRepo, patientRepo);
    repo.create.mockImplementation(async (input: any) => ({
      ...base,
      ...input,
      prescription_number: input.prescription_number ?? null,
      items: [],
    })) as any;
  });

  it('formatea la numeración controlada con ceros a la izquierda', () => {
    expect(formatControlledPrescriptionNumber('P', 2026, 7)).toBe('RX-P-2026-000007');
  });

  it('asigna serie P a psicotrópicos y exige medicamento controlado', async () => {
    typeRepo.findById.mockResolvedValue(type('PSYCHOTROPIC', true, 2) as any);
    medRepo.findById.mockResolvedValue(medication(true) as any);

    const result = await create();

    expect(result.error).toBeUndefined();
    const arg = (repo.create as jest.Mock).mock.calls[0][0];
    expect(arg.prescription_number_series).toBe('P');
    expect(arg.max_renewals).toBe(2);
  });

  it('asigna serie E a estupefacientes', async () => {
    typeRepo.findById.mockResolvedValue(type('NARCOTIC', true, 0) as any);
    medRepo.findById.mockResolvedValue(medication(true) as any);

    await create();

    expect((repo.create as jest.Mock).mock.calls[0][0].prescription_number_series).toBe('E');
  });

  it('rechaza receta controlada sin medicamentos controlados', async () => {
    typeRepo.findById.mockResolvedValue(type('PSYCHOTROPIC', true, 2) as any);
    medRepo.findById.mockResolvedValue(medication(false) as any);

    const result = await create();

    expect(result.error).toMatch(/controlad/i);
    expect(repo.create).not.toHaveBeenCalled();
  });

  it('rechaza medicamento controlado en receta común', async () => {
    typeRepo.findById.mockResolvedValue(type('COMMON', false, 0) as any);
    medRepo.findById.mockResolvedValue(medication(true) as any);

    const result = await create();

    expect(result.error).toMatch(/controlad/i);
    expect(repo.create).not.toHaveBeenCalled();
  });

  it('limita las renovaciones solicitadas al máximo del tipo', async () => {
    typeRepo.findById.mockResolvedValue(type('PSYCHOTROPIC', true, 1) as any);
    medRepo.findById.mockResolvedValue(medication(true) as any);

    await create({ max_renewals: 99 });

    expect((repo.create as jest.Mock).mock.calls[0][0].max_renewals).toBe(1);
  });

  it('renueva una receta controlada mientras no alcance el límite', async () => {
    typeRepo.findById.mockResolvedValue(type('PSYCHOTROPIC', true, 2) as any);
    repo.findById.mockResolvedValue({ ...base, items: [] } as PrescriptionDetail);
    repo.renew.mockResolvedValue({ ...base, renewal_count: 1, items: [] } as PrescriptionDetail);

    const result = await service.renew(base.id);

    expect(result.error).toBeUndefined();
    expect(result.prescription?.renewal_count).toBe(1);
    expect(repo.renew).toHaveBeenCalledWith(base.id);
  });

  it('bloquea la renovación cuando se alcanzó el límite', async () => {
    typeRepo.findById.mockResolvedValue(type('PSYCHOTROPIC', true, 2) as any);
    repo.findById.mockResolvedValue({ ...base, renewal_count: 2, items: [] } as PrescriptionDetail);

    const result = await service.renew(base.id);

    expect(result.error).toMatch(/límite|renovaci/i);
    expect(repo.renew).not.toHaveBeenCalled();
  });

  it('bloquea la renovación de recetas no renovables', async () => {
    typeRepo.findById.mockResolvedValue(type('COMMON', false, 0) as any);
    repo.findById.mockResolvedValue({ ...base, max_renewals: 0, items: [] } as PrescriptionDetail);

    const result = await service.renew(base.id);

    expect(result.error).toMatch(/renov/i);
    expect(repo.renew).not.toHaveBeenCalled();
  });
});
