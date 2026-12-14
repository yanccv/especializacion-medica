/**
 * Pruebas del módulo Specialties — TDD (Test-Driven Development)
 * Medical-System — Consultorio Médico Especializado (Venezuela)
 *
 * Ciclo RED → GREEN → REFACTOR.
 * Cubre el catálogo base (Task 2.1) con repositorio en memoria (DIP) y
 * controladores con req/res simulados.
 */

import { Response } from 'express';
import { ISpecialtyRepository } from './specialties.repository.interface';
import { Specialty, SpecialtyFilters, SpecialtyListResult } from './specialties.types';
import { SpecialtyService, normalizeSpecialtyConfig } from './specialties.service';
import {
  listSpecialtiesController,
  getSpecialtyByIdController,
  getSpecialtyByCodeController,
  AuthenticatedRequest,
} from './specialties.controller';

const MG_ID = '00000000-0000-4000-8000-000000000001';
const MISSING_ID = '00000000-0000-4000-8000-000000000099';

function buildSpecialty(overrides: Partial<Specialty> = {}): Specialty {
  return {
    id: MG_ID,
    code: 'MG',
    name: 'Medicina General',
    description: 'Atención primaria',
    handles_controlled_substances: false,
    default_duration_min: 30,
    is_active: true,
    config: {
      fields: ['antecedentes', 'examen_fisico'],
      vital_signs: ['bp_sys', 'bp_dia', 'pulse'],
      icd10_frequent: ['R51', 'Z00.00'],
      handles_controlled: false,
      default_fee: 15,
      reminder_messages: {
        confirmation: 'Cita confirmada',
        reminder_48h: 'Su cita en 48 horas',
        reminder_24h: 'Su cita mañana',
      },
    },
    created_at: new Date('2026-12-14T00:00:00Z'),
    updated_at: new Date('2026-12-14T00:00:00Z'),
    ...overrides,
  };
}

class InMemorySpecialtyRepository implements ISpecialtyRepository {
  constructor(public items: Specialty[] = [buildSpecialty()]) {}

  async list(filters: SpecialtyFilters = {}): Promise<SpecialtyListResult> {
    let items = filters.includeInactive
      ? [...this.items]
      : this.items.filter((s) => s.is_active);

    if (filters.search) {
      const term = filters.search.toLowerCase();
      items = items.filter(
        (s) =>
          s.name.toLowerCase().includes(term) ||
          s.code.toLowerCase().includes(term)
      );
    }

    const total = items.length;
    const offset = filters.offset ?? 0;
    const limit = filters.limit ?? total;
    return { specialties: items.slice(offset, offset + limit), total };
  }

  async findById(id: string): Promise<Specialty | null> {
    return this.items.find((s) => s.id === id) ?? null;
  }

  async findByCode(code: string): Promise<Specialty | null> {
    return this.items.find((s) => s.code === code) ?? null;
  }
}

function mockRes() {
  const res: any = {};
  res.status = jest.fn((code: number) => {
    res.statusCode = code;
    return res;
  });
  res.json = jest.fn((body: any) => {
    res.body = body;
    return res;
  });
  return res as Response & { statusCode?: number; body?: any };
}

function mockReq(params: any = {}, service?: SpecialtyService): AuthenticatedRequest {
  return {
    params,
    query: {},
    app: { locals: { specialtyService: service } },
  } as any;
}

describe('SpecialtyService', () => {
  it('debería listar solo especialidades activas por defecto', async () => {
    const repository = new InMemorySpecialtyRepository([
      buildSpecialty(),
      buildSpecialty({ id: 'sp-2', code: 'PED', name: 'Pediatría', is_active: false }),
    ]);
    const service = new SpecialtyService(repository);

    const result = await service.listSpecialties();

    expect(result.specialties).toHaveLength(1);
    expect(result.specialties[0].code).toBe('MG');
    expect(result.total).toBe(1);
  });

  it('debería permitir incluir inactivas y buscar por nombre o código', async () => {
    const repository = new InMemorySpecialtyRepository([
      buildSpecialty(),
      buildSpecialty({ id: 'sp-2', code: 'PED', name: 'Pediatría', is_active: false }),
      buildSpecialty({ id: 'sp-3', code: 'CAR', name: 'Cardiología' }),
    ]);
    const service = new SpecialtyService(repository);

    const all = await service.listSpecialties({ includeInactive: true });
    expect(all.total).toBe(3);

    const found = await service.listSpecialties({ search: 'ped' });
    expect(found.specialties).toHaveLength(0); // inactiva excluida por defecto

    const foundInactive = await service.listSpecialties({
      search: 'ped',
      includeInactive: true,
    });
    expect(foundInactive.specialties[0].code).toBe('PED');
  });

  it('debería rechazar límites inválidos', async () => {
    const service = new SpecialtyService(new InMemorySpecialtyRepository());

    await expect(
      service.listSpecialties({ limit: -1, offset: -5 })
    ).rejects.toThrow(/límite|offset/i);
  });

  it('debería obtener por id y fallar si no existe o el id es inválido', async () => {
    const service = new SpecialtyService(new InMemorySpecialtyRepository());

    const ok = await service.getSpecialtyById(MG_ID);
    expect(ok.specialty?.code).toBe('MG');
    expect(ok.error).toBeUndefined();

    const missing = await service.getSpecialtyById(MISSING_ID);
    expect(missing.specialty).toBeNull();
    expect(missing.error).toMatch(/no encontrada/i);

    const invalid = await service.getSpecialtyById('no-existe');
    expect(invalid.error).toMatch(/inválido/i);
  });

  it('debería normalizar el código a mayúsculas al buscar', async () => {
    const repository = new InMemorySpecialtyRepository();
    const spy = jest.spyOn(repository, 'findByCode');
    const service = new SpecialtyService(repository);

    const result = await service.getSpecialtyByCode('  mg ');

    expect(result.specialty?.name).toBe('Medicina General');
    expect(spy).toHaveBeenCalledWith('MG');
  });

  it('debería completar valores por defecto en una configuración parcial', () => {
    const config = normalizeSpecialtyConfig({ fields: ['antecedentes'] });

    expect(config.fields).toEqual(['antecedentes']);
    expect(config.vital_signs).toEqual([]);
    expect(config.icd10_frequent).toEqual([]);
    expect(config.handles_controlled).toBe(false);
    expect(config.default_fee).toBe(0);
    expect(config.reminder_messages).toEqual({
      confirmation: '',
      reminder_48h: '',
      reminder_24h: '',
    });
  });
});

describe('Specialties controllers', () => {
  it('GET /specialties debería responder 200 con el catálogo', async () => {
    const service = new SpecialtyService(new InMemorySpecialtyRepository());
    const req = mockReq({}, service);
    const res = mockRes();

    await listSpecialtiesController(req, res);

    expect(res.statusCode).toBeUndefined(); // res.json directo
    expect(res.body.success).toBe(true);
    expect(res.body.data.specialties).toHaveLength(1);
  });

  it('GET /specialties/:id debería responder 200, 404 o 400', async () => {
    const service = new SpecialtyService(new InMemorySpecialtyRepository());
    const okRes = mockRes();
    await getSpecialtyByIdController(mockReq({ id: MG_ID }, service), okRes);
    expect(okRes.body.success).toBe(true);
    expect(okRes.body.data.code).toBe('MG');

    const missingRes = mockRes();
    await getSpecialtyByIdController(mockReq({ id: MISSING_ID }, service), missingRes);
    expect(missingRes.statusCode).toBe(404);
    expect(missingRes.body.error).toMatch(/no encontrada/i);

    const invalidRes = mockRes();
    await getSpecialtyByIdController(mockReq({ id: 'no-existe' }, service), invalidRes);
    expect(invalidRes.statusCode).toBe(400);
    expect(invalidRes.body.error).toMatch(/inválido/i);
  });

  it('GET /specialties/code/:code debería responder 200 y validar el código', async () => {
    const service = new SpecialtyService(new InMemorySpecialtyRepository());

    const okRes = mockRes();
    await getSpecialtyByCodeController(mockReq({ code: 'mg' }, service), okRes);
    expect(okRes.body.data.code).toBe('MG');

    const badRes = mockRes();
    await getSpecialtyByCodeController(mockReq({}, service), badRes);
    expect(badRes.statusCode).toBe(400);
  });
});
