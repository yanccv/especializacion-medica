/**
 * Pruebas TDD de validación y servicio de tasas IVA/ISLR
 */

import { validateTaxRateInput } from './tax-rates.validation';
import { TaxRateService } from './tax-rates.service';
import { TaxRate, CreateTaxRateInput } from './tax-rates.types';

describe('validateTaxRateInput', () => {
  it('valida tipo, porcentaje, fecha inicio y fecha fin nula (vigente)', () => {
    const { value, error } = validateTaxRateInput({
      tax_type: 'IVA',
      percentage: 16,
      effective_from: '2026-01-01',
      effective_to: null,
    });
    expect(error).toBeUndefined();
    expect(value).toEqual({
      tax_type: 'IVA',
      percentage: 16,
      effective_from: '2026-01-01',
      effective_to: null,
    });
  });

  it('rechaza tipo inválido, porcentaje fuera de rango y fechas inconsistentes', () => {
    expect(validateTaxRateInput({ tax_type: 'OTRO' as any, percentage: 10, effective_from: '2026-01-01' }).error)
      .toContain('Tipo de impuesto');
    expect(validateTaxRateInput({ tax_type: 'ISLR', percentage: 101, effective_from: '2026-01-01' }).error)
      .toContain('porcentaje');
    expect(validateTaxRateInput({ tax_type: 'ISLR', percentage: 3, effective_from: '2026-05-01', effective_to: '2026-04-30' }).error)
      .toContain('fecha fin');
    expect(validateTaxRateInput({ tax_type: 'ISLR', percentage: 3, effective_from: '2026-02-30' }).error)
      .toContain('fecha inicio');
  });
});

function makeRate(overrides: Partial<TaxRate> = {}): TaxRate {
  return {
    id: 'rate-1',
    tax_type: 'IVA',
    percentage: 16,
    effective_from: '2026-01-01',
    effective_to: null,
    created_at: new Date(),
    updated_at: new Date(),
    ...overrides,
  };
}

describe('TaxRateService', () => {
  it('cierra la tasa anterior al crear una nueva vigente del mismo tipo', async () => {
    const previous = makeRate();
    const repo = {
      list: jest.fn(),
      findById: jest.fn(),
      findActive: jest.fn().mockResolvedValue(previous),
      create: jest.fn().mockImplementation((input) =>
        Promise.resolve(makeRate({ ...input, id: 'rate-2' }))
      ),
      update: jest.fn().mockResolvedValue(makeRate({ effective_to: '2026-06-30' })),
      delete: jest.fn(),
    };
    const service = new TaxRateService(repo as any);
    const result = await service.create({
      tax_type: 'IVA',
      percentage: 8,
      effective_from: '2026-07-01',
      effective_to: null,
    } as CreateTaxRateInput);

    expect(result.error).toBeUndefined();
    expect(repo.update).toHaveBeenCalledWith('rate-1', { effective_to: '2026-06-30' });
    expect(repo.create).toHaveBeenCalledWith({
      tax_type: 'IVA',
      percentage: 8,
      effective_from: '2026-07-01',
      effective_to: null,
    });
  });

  it('rechaza crear una tasa que solapa con vigencia existente', async () => {
    const repo = {
      findActive: jest.fn().mockResolvedValue(makeRate({ effective_from: '2026-01-01' })),
      create: jest.fn(),
      update: jest.fn(),
    };
    const service = new TaxRateService(repo as any);
    const result = await service.create({
      tax_type: 'IVA',
      percentage: 8,
      effective_from: '2026-01-01',
    });
    expect(result.error).toContain('vigente');
    expect(repo.create).not.toHaveBeenCalled();
    expect(repo.update).not.toHaveBeenCalled();
  });

  it('no cierra tasas de otro tipo ni fechas futuras sin vigencia previa', async () => {
    const repo = {
      findActive: jest.fn().mockResolvedValue(null),
      create: jest.fn().mockImplementation((input) => Promise.resolve(makeRate({ ...input }))),
      update: jest.fn(),
    };
    const service = new TaxRateService(repo as any);
    await service.create({ tax_type: 'ISLR', percentage: 3, effective_from: '2026-01-01' });
    expect(repo.update).not.toHaveBeenCalled();
  });

  it('devuelve la tasa activa y maneja CRUD', async () => {
    const rate = makeRate({ tax_type: 'ISLR', percentage: 2 });
    const repo = {
      list: jest.fn().mockResolvedValue({ tax_rates: [rate], total: 1 }),
      findActive: jest.fn().mockResolvedValue(rate),
      findById: jest.fn().mockResolvedValue(rate),
      create: jest.fn().mockResolvedValue(rate),
      update: jest.fn().mockResolvedValue({ ...rate, percentage: 3 }),
      delete: jest.fn().mockImplementation((id: string) => Promise.resolve(id === 'rate-1')),
    };
    const service = new TaxRateService(repo as any);

    expect((await service.getActive('ISLR')).tax_rate?.percentage).toBe(2);
    expect((await service.list({ tax_type: 'ISLR' })).total).toBe(1);
    expect((await service.update('rate-1', { percentage: 3 })).tax_rate?.percentage).toBe(3);
    expect((await service.delete('rate-1')).success).toBe(true);
    expect((await service.delete('missing')).success).toBe(false);
    expect((await service.create({} as any)).error).toBeDefined();
  });
});
