/**
 * Pruebas de plantillas BASE por especialidad — TDD
 * Medical-System — Consultorio Médico Especializado (Venezuela)
 *
 * Task 2.2: Catálogo solo lectura de plantillas del sistema.
 */

import { Response } from 'express';
import { ISpecialtyTemplateRepository } from './specialty-templates.repository.interface';
import { SpecialtyTemplate, TemplateField } from './specialty-templates.types';
import {
  SpecialtyTemplateService,
  normalizeTemplateFields,
} from './specialty-templates.service';
import { listBaseTemplatesController, AuthenticatedRequest } from './specialty-templates.controller';

const MG_ID = '00000000-0000-4000-8000-000000000001';
const CAR_ID = '00000000-0000-4000-8000-000000000002';

function field(name: string, order: number): TemplateField {
  return {
    id: name,
    name,
    label: name,
    type: 'textarea',
    required: false,
    options: [],
    order,
    visible: true,
  };
}

function template(overrides: Partial<SpecialtyTemplate> = {}): SpecialtyTemplate {
  return {
    id: 'tpl-1',
    specialty_id: MG_ID,
    template_name: 'Consulta general',
    fields: [field('antecedentes', 1), field('examen_fisico', 2)],
    is_system: true,
    created_at: new Date('2026-12-14T00:00:00Z'),
    ...overrides,
  };
}

class InMemoryTemplateRepository implements ISpecialtyTemplateRepository {
  constructor(
    public items: SpecialtyTemplate[] = [
      template(),
      template({ id: 'tpl-2', template_name: 'Control de seguimiento' }),
      template({ id: 'tpl-3', specialty_id: CAR_ID, template_name: 'Control cardiológico' }),
    ]
  ) {}

  async listBySpecialtyId(specialtyId: string): Promise<SpecialtyTemplate[]> {
    return this.items.filter((t) => t.specialty_id === specialtyId);
  }

  async findById(id: string): Promise<SpecialtyTemplate | null> {
    return this.items.find((t) => t.id === id) ?? null;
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

function mockReq(params: any = {}, service?: SpecialtyTemplateService): AuthenticatedRequest {
  return {
    params,
    query: {},
    app: { locals: { specialtyTemplateService: service } },
  } as any;
}

describe('SpecialtyTemplateService', () => {
  it('debería listar solo las plantillas de la especialidad solicitada', async () => {
    const service = new SpecialtyTemplateService(new InMemoryTemplateRepository());

    const mg = await service.listBaseTemplates(MG_ID);
    expect(mg.templates).toHaveLength(2);
    expect(mg.templates.map((t) => t.template_name)).toEqual([
      'Consulta general',
      'Control de seguimiento',
    ]);

    const car = await service.listBaseTemplates(CAR_ID);
    expect(car.templates).toHaveLength(1);
    expect(car.templates[0].template_name).toBe('Control cardiológico');
  });

  it('debería rechazar IDs inválidos', async () => {
    const service = new SpecialtyTemplateService(new InMemoryTemplateRepository());

    const missing = await service.listBaseTemplates('');
    expect(missing.error).toMatch(/requerido/i);

    const invalid = await service.listBaseTemplates('no-es-uuid');
    expect(invalid.error).toMatch(/inválido/i);
  });

  it('debería completar valores por defecto en campos parciales', () => {
    const fields = normalizeTemplateFields([
      { name: 'antecedentes', label: 'Antecedentes' },
      { id: 'ecg', name: 'ecg', type: 'checkbox', required: true, order: 7 },
    ]);

    expect(fields[0]).toMatchObject({
      id: 'antecedentes',
      type: 'text',
      required: false,
      options: [],
      order: 1,
      visible: true,
    });
    expect(fields[1]).toMatchObject({
      id: 'ecg',
      type: 'checkbox',
      required: true,
      order: 7,
    });
  });
});

describe('listBaseTemplatesController', () => {
  it('debería responder 200 con las plantillas base', async () => {
    const service = new SpecialtyTemplateService(new InMemoryTemplateRepository());
    const res = mockRes();

    await listBaseTemplatesController(mockReq({ id: MG_ID }, service), res);

    expect(res.body.success).toBe(true);
    expect(res.body.data.templates).toHaveLength(2);
  });

  it('debería responder 400 si el ID es inválido', async () => {
    const service = new SpecialtyTemplateService(new InMemoryTemplateRepository());
    const res = mockRes();

    await listBaseTemplatesController(mockReq({ id: 'bad' }, service), res);

    expect(res.statusCode).toBe(400);
    expect(res.body.error).toMatch(/inválido/i);
  });
});
