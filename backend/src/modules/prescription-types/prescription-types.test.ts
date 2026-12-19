import { PrescriptionTypeService } from './prescription-types.service';
import { IPrescriptionTypeRepository } from './prescription-types.repository.interface';
import { PrescriptionType } from './prescription-types.types';

describe('PrescriptionTypeService', () => {
  let service: PrescriptionTypeService;
  let repo: jest.Mocked<IPrescriptionTypeRepository>;

  const common: PrescriptionType = {
    id: '11111111-1111-4111-8111-111111111111',
    name: 'Receta común',
    code: 'COMMON',
    requires_special_form: false,
    max_renewals: 0,
    is_active: true,
    created_at: new Date('2026-12-18T00:00:00Z'),
  };

  beforeEach(() => {
    repo = { list: jest.fn(), findById: jest.fn(), findByCode: jest.fn() };
    service = new PrescriptionTypeService(repo);
  });

  it('lista tipos de receta activos por defecto', async () => {
    repo.list.mockResolvedValue([common]);
    const result = await service.list();
    expect(repo.list).toHaveBeenCalledWith({ includeInactive: false });
    expect(result).toEqual([common]);
  });

  it('lista incluyendo inactivos cuando se solicita', async () => {
    repo.list.mockResolvedValue([common]);
    await service.list(true);
    expect(repo.list).toHaveBeenCalledWith({ includeInactive: true });
  });

  it('obtiene por id', async () => {
    repo.findById.mockResolvedValue(common);
    const result = await service.getById(common.id);
    expect(result.type?.code).toBe('COMMON');
  });

  it('rechaza id inválido', async () => {
    const result = await service.getById('no-uuid');
    expect(result.error).toMatch(/inválido/i);
    expect(repo.findById).not.toHaveBeenCalled();
  });

  it('retorna error cuando no existe', async () => {
    repo.findById.mockResolvedValue(null);
    const result = await service.getById(common.id);
    expect(result.error).toMatch(/no encontrado/i);
  });

  it('obtiene por código normalizado', async () => {
    repo.findByCode.mockResolvedValue(common);
    const result = await service.getByCode(' common ');
    expect(repo.findByCode).toHaveBeenCalledWith('COMMON');
    expect(result.type?.name).toBe('Receta común');
  });

  it('rechaza código vacío', async () => {
    const result = await service.getByCode('  ');
    expect(result.error).toMatch(/código/i);
  });
});
