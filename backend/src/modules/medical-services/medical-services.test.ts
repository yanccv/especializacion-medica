/**
 * Pruebas TDD de validación y servicio de servicios médicos
 */

import { normalizeMedicalServiceInput } from './medical-services.validation';
import { MedicalServiceService } from './medical-services.service';

describe('normalizeMedicalServiceInput', () => {
  it('normaliza precio, moneda e includes_iva', () => {
    const { value, error } = normalizeMedicalServiceInput({
      doctor_id: 'doctor-1',
      name: '  Consulta especializada  ',
      unit_price: '120.5' as any,
      currency: 'usd' as any,
      includes_iva: true,
    });
    expect(error).toBeUndefined();
    expect(value).toEqual({
      doctor_id: 'doctor-1',
      name: 'Consulta especializada',
      unit_price: 120.5,
      currency: 'USD',
      includes_iva: true,
    });
  });

  it('rechaza precio negativo y moneda inválida', () => {
    expect(normalizeMedicalServiceInput({ unit_price: -1 }).error).toContain('precio');
    expect(normalizeMedicalServiceInput({ currency: 'EUR' as any }).error).toContain('Moneda');
    expect(normalizeMedicalServiceInput({ name: '  ' }).error).toContain('nombre');
  });
});

describe('MedicalServiceService', () => {
  const makeRepo = () => ({
    list: jest.fn().mockResolvedValue({ services: [], total: 0 }),
    findById: jest.fn().mockResolvedValue(null),
    doctorExists: jest.fn().mockResolvedValue(true),
    isDoctorTitular: jest.fn().mockResolvedValue(true),
    create: jest.fn().mockImplementation((input) => Promise.resolve({ id: 'service-1', ...input, is_active: true })),
    update: jest.fn().mockResolvedValue(null),
    delete: jest.fn().mockResolvedValue(true),
  });

  it('crea un servicio médico asociado a un médico con flag includes_iva', async () => {
    const repo = makeRepo();
    const service = new MedicalServiceService(repo as any);
    const result = await service.create({
      doctor_id: 'doctor-1',
      name: 'Consulta de traumatología',
      unit_price: 100,
      currency: 'VES',
      includes_iva: true,
    });
    expect(result.error).toBeUndefined();
    expect(result.service).toEqual(expect.objectContaining({
      doctor_id: 'doctor-1',
      includes_iva: true,
      unit_price: 100,
    }));
  });

  it('rechaza un médico inexistente o que no sea médico titular', async () => {
    const repo = makeRepo();
    repo.isDoctorTitular.mockResolvedValue(false);
    const service = new MedicalServiceService(repo as any);
    const result = await service.create({
      doctor_id: 'ghost',
      name: 'Consulta',
      unit_price: 10,
    });
    expect(result.error).toContain('médico titular');
    expect(repo.create).not.toHaveBeenCalled();
  });

  it('filtra por médico y reporta servicio no encontrado', async () => {
    const repo = makeRepo();
    const service = new MedicalServiceService(repo as any);
    await service.list({ doctor_id: 'doctor-1' });
    expect(repo.list).toHaveBeenCalledWith({ doctor_id: 'doctor-1' });
    expect((await service.getById('missing')).error).toContain('no encontrado');
  });
});
