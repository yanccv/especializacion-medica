/**
 * Pruebas del módulo Medications — TDD
 * Medical-System — Consultorio Médico Especializado (Venezuela)
 */

import { MedicationService } from './medications.service';
import { IMedicationRepository } from './medications.repository.interface';
import { Medication } from './medications.types';

describe('MedicationService', () => {
  let service: MedicationService;
  let repo: jest.Mocked<IMedicationRepository>;

  const sample: Medication = {
    id: '11111111-1111-4111-8111-111111111111',
    dcn: 'Acetaminofén',
    brand_name: 'Atamel',
    concentration: '500 mg',
    pharmaceutical_form: 'tableta',
    mpps_registration_number: 'MPPS-123',
    is_controlled: false,
    controlled_schedule: null,
    is_active: true,
    created_at: new Date('2026-12-18T00:00:00Z'),
  };

  beforeEach(() => {
    repo = {
      list: jest.fn(),
      findById: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      deactivate: jest.fn(),
    };
    service = new MedicationService(repo);
  });

  it('lista medicamentos normalizando búsqueda y paginación', async () => {
    repo.list.mockResolvedValue({ medications: [sample], total: 1 });

    const result = await service.list({ search: '  aceta  ', limit: 10, offset: 0 });

    expect(repo.list).toHaveBeenCalledWith({ search: 'aceta', limit: 10, offset: 0, controlled: undefined, includeInactive: false });
    expect(result.total).toBe(1);
    expect(result.medications[0].dcn).toBe('Acetaminofén');
  });

  it('rechaza límite/offset inválidos', async () => {
    await expect(service.list({ limit: -1 })).rejects.toThrow(/límite/i);
    await expect(service.list({ offset: -2 })).rejects.toThrow(/offset/i);
  });

  it('crea medicamento con datos válidos', async () => {
    repo.create.mockImplementation(async (input) => ({ ...sample, ...input, id: sample.id, created_at: sample.created_at } as Medication));

    const result = await service.create({
      dcn: '  Ibuprofeno  ',
      brand_name: 'Advil',
      concentration: '400 mg',
      pharmaceutical_form: 'cápsula',
      is_controlled: false,
    });

    expect(result.error).toBeUndefined();
    expect(repo.create).toHaveBeenCalledWith(expect.objectContaining({
      dcn: 'Ibuprofeno',
      brand_name: 'Advil',
      is_controlled: false,
    }));
  });

  it('rechaza creación sin DCN', async () => {
    const result = await service.create({ dcn: '  ' } as any);
    expect(result.error).toMatch(/DCN/i);
    expect(repo.create).not.toHaveBeenCalled();
  });

  it('rechaza medicamento controlado sin horario/control_schedule cuando se marca controlado', async () => {
    const result = await service.create({ dcn: 'Morfina', is_controlled: true, controlled_schedule: '' } as any);
    expect(result.error).toMatch(/control/i);
  });

  it('actualiza medicamento existente', async () => {
    repo.findById.mockResolvedValue(sample);
    repo.update.mockImplementation(async (_id, input) => ({ ...sample, ...input } as Medication));

    const result = await service.update(sample.id, { brand_name: 'Genérico', is_active: false });

    expect(result.error).toBeUndefined();
    expect(repo.update).toHaveBeenCalledWith(sample.id, expect.objectContaining({ brand_name: 'Genérico', is_active: false }));
  });

  it('retorna error al actualizar id inexistente', async () => {
    repo.findById.mockResolvedValue(null);
    const result = await service.update(sample.id, { brand_name: 'X' });
    expect(result.error).toMatch(/no encontrado/i);
  });

  it('da de baja un medicamento (borrado lógico)', async () => {
    repo.findById.mockResolvedValue(sample);
    repo.deactivate.mockResolvedValue({ ...sample, is_active: false });

    const result = await service.delete(sample.id);

    expect(result.error).toBeUndefined();
    expect(result.medication?.is_active).toBe(false);
    expect(repo.deactivate).toHaveBeenCalledWith(sample.id);
  });

  it('retorna error al dar de baja un medicamento inexistente', async () => {
    repo.findById.mockResolvedValue(null);
    const result = await service.delete(sample.id);

    expect(result.error).toMatch(/no encontrado/i);
    expect(repo.deactivate).not.toHaveBeenCalled();
  });

  it('rechaza borrado lógico con id inválido', async () => {
    const result = await service.delete('no-es-uuid');
    expect(result.error).toMatch(/inválido/i);
    expect(repo.findById).not.toHaveBeenCalled();
    expect(repo.deactivate).not.toHaveBeenCalled();
  });
});
