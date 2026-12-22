import { InvoiceSeriesService } from './invoice-series.service';
import { IInvoiceSeriesRepository } from './invoice-series.repository.interface';

describe('InvoiceSeriesService', () => {
  let repo: jest.Mocked<IInvoiceSeriesRepository>;
  let service: InvoiceSeriesService;

  const sample = {
    id: '11111111-1111-4111-8111-111111111111',
    clinic_config_id: '22222222-2222-4222-8222-222222222222',
    series_code: 'A',
    establishment_code: '0001',
    point_of_sale: '001',
    last_number: 0,
    is_active: true,
    created_at: new Date('2026-01-01T00:00:00Z'),
  };

  beforeEach(() => {
    repo = {
      list: jest.fn(),
      findById: jest.fn(),
      findActive: jest.fn(),
      findByCode: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      reserveNextNumber: jest.fn(),
    };
    service = new InvoiceSeriesService(repo);
  });

  it('lista series', async () => {
    repo.list.mockResolvedValue({ series: [sample], total: 1 });
    const result = await service.list(sample.clinic_config_id!);
    expect(repo.list).toHaveBeenCalledWith(sample.clinic_config_id);
    expect(result.total).toBe(1);
  });

  it('rechaza clinicConfigId inválido al listar', async () => {
    await expect(service.list('bad')).rejects.toThrow(/inválido/i);
  });

  it('crea serie normalizando código', async () => {
    repo.findByCode.mockResolvedValue(null);
    repo.create.mockImplementation(async (input) => ({ ...sample, ...input } as any));
    const result = await service.create({ clinic_config_id: sample.clinic_config_id, series_code: ' b ', establishment_code: '0001', point_of_sale: '001' });
    expect(result.error).toBeUndefined();
    expect(repo.create).toHaveBeenCalledWith(expect.objectContaining({ series_code: 'B' }));
  });

  it('rechaza código de serie duplicado', async () => {
    repo.findByCode.mockResolvedValue(sample);
    const result = await service.create({ series_code: 'a' });
    expect(result.error).toMatch(/ya existe/i);
    expect(repo.create).not.toHaveBeenCalled();
  });

  it('rechaza last_number negativo', async () => {
    const result = await service.create({ series_code: 'B', last_number: -1 });
    expect(result.error).toMatch(/entero no negativo/i);
    expect(repo.create).not.toHaveBeenCalled();
  });

  it('rechaza creación sin código', async () => {
    const result = await service.create({ series_code: '  ' } as any);
    expect(result.error).toMatch(/código/i);
    expect(repo.create).not.toHaveBeenCalled();
  });

  it('actualiza serie', async () => {
    repo.update.mockResolvedValue({ ...sample, is_active: false });
    const result = await service.update(sample.id, { is_active: false });
    expect(result.series?.is_active).toBe(false);
  });

  it('rechaza update con id inválido', async () => {
    const result = await service.update('bad', { is_active: false });
    expect(result.error).toMatch(/inválido/i);
  });
});
