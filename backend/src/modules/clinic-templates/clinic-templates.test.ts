/**
 * Pruebas de plantillas personalizadas del consultorio — TDD (Task 2.3)
 * Medical-System — Consultorio Médico Especializado (Venezuela)
 */

import { Response } from 'express';
import { IClinicTemplateRepository } from './clinic-templates.repository.interface';
import {
  ClinicConsultationTemplate,
  CreateClinicTemplateInput,
  UpdateClinicTemplateInput,
} from './clinic-templates.types';
import { ClinicTemplateService } from './clinic-templates.service';
import { normalizeTemplateFields } from '../specialty-templates/specialty-templates.config';
import {
  createClinicTemplateController,
  listClinicTemplatesController,
  getClinicTemplateController,
  updateClinicTemplateController,
  activateClinicTemplateController,
  deleteClinicTemplateController,
  AuthenticatedRequest,
} from './clinic-templates.controller';

const CLINIC_ID = '00000000-0000-4000-8000-000000000001';
const OTHER_CLINIC_ID = '00000000-0000-4000-8000-000000000002';
const TEMPLATE_ID = '00000000-0000-4000-8000-000000000011';
const BASE_ID = '00000000-0000-4000-8000-000000000021';
const USER_ID = '00000000-0000-4000-8000-000000000031';

function makeTemplate(overrides: Partial<ClinicConsultationTemplate> = {}): ClinicConsultationTemplate {
  return {
    id: TEMPLATE_ID,
    clinic_config_id: CLINIC_ID,
    specialty_id: null,
    base_template_id: BASE_ID,
    template_name: 'Mi consulta',
    fields: [
      {
        id: 'antecedentes',
        name: 'antecedentes',
        label: 'Antecedentes',
        type: 'textarea',
        required: true,
        options: [],
        order: 1,
        visible: true,
      },
    ],
    is_active: true,
    created_by: USER_ID,
    created_at: new Date('2026-12-14T00:00:00Z'),
    updated_at: new Date('2026-12-14T00:00:00Z'),
    ...overrides,
  };
}

const createInput: CreateClinicTemplateInput = {
  clinic_config_id: CLINIC_ID,
  base_template_id: BASE_ID,
  template_name: 'Mi consulta',
  fields: [{ name: 'antecedentes', label: 'Antecedentes', type: 'textarea', required: true }],
  created_by: USER_ID,
};

class InMemoryClinicTemplateRepository implements IClinicTemplateRepository {
  public usages = 0;
  public items: ClinicConsultationTemplate[];

  constructor(items: ClinicConsultationTemplate[] = [makeTemplate()]) {
    this.items = items;
  }

  async listByClinic(clinicConfigId: string): Promise<ClinicConsultationTemplate[]> {
    return this.items.filter((t) => t.clinic_config_id === clinicConfigId);
  }

  async findById(id: string): Promise<ClinicConsultationTemplate | null> {
    return this.items.find((t) => t.id === id) ?? null;
  }

  async create(input: CreateClinicTemplateInput): Promise<ClinicConsultationTemplate> {
    const created = makeTemplate({
      id: '00000000-0000-4000-8000-000000000099',
      ...input,
      fields: normalizeTemplateFields(input.fields),
      created_by: input.created_by ?? null,
      is_active: input.is_active ?? true,
    });
    this.items.push(created);
    return created;
  }

  async update(
    id: string,
    input: UpdateClinicTemplateInput
  ): Promise<ClinicConsultationTemplate | null> {
    const found = this.items.find((t) => t.id === id);
    if (!found) return null;
    Object.assign(found, input);
    return found;
  }

  async activate(id: string, clinicConfigId: string): Promise<void> {
    this.items.forEach((t) => {
      if (t.clinic_config_id === clinicConfigId) {
        t.is_active = t.id === id;
      }
    });
  }

  async hasActive(clinicConfigId: string): Promise<boolean> {
    return this.items.some((t) => t.clinic_config_id === clinicConfigId && t.is_active);
  }

  async countUsages(_id: string): Promise<number> {
    return this.usages;
  }

  async remove(id: string): Promise<void> {
    this.items = this.items.filter((t) => t.id !== id);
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

function mockReq(
  service: ClinicTemplateService,
  options: { params?: any; body?: any; query?: any; clinicId?: string } = {}
): AuthenticatedRequest {
  return {
    params: options.params ?? {},
    body: options.body ?? {},
    query: options.query ?? {},
    user: { id: USER_ID, clinic_config_id: options.clinicId ?? CLINIC_ID },
    app: { locals: { clinicTemplateService: service } },
  } as any;
}

describe('ClinicTemplateService', () => {
  it('debería crear una plantilla con campos normalizados y derivada de una base', async () => {
    const service = new ClinicTemplateService(new InMemoryClinicTemplateRepository());

    const result = await service.create(createInput);

    expect(result.error).toBeUndefined();
    expect(result.template?.template_name).toBe('Mi consulta');
    expect(result.template?.base_template_id).toBe(BASE_ID);
    expect(result.template?.fields[0]).toMatchObject({ id: 'antecedentes', visible: true });
  });

  it('no debería activar una segunda plantilla si ya hay una activa', async () => {
    const repo = new InMemoryClinicTemplateRepository(); // ya tiene una activa
    const service = new ClinicTemplateService(repo);

    const result = await service.create(createInput);

    expect(result.template?.is_active).toBe(false);
  });

  it('debería rechazar creación sin nombre, campos o consultorio', async () => {
    const service = new ClinicTemplateService(new InMemoryClinicTemplateRepository());

    expect((await service.create({ ...createInput, template_name: '' })).error).toMatch(/nombre/i);
    expect((await service.create({ ...createInput, fields: [] })).error).toMatch(/campo/i);
    expect(
      (await service.create({ ...createInput, clinic_config_id: 'bad' })).error
    ).toMatch(/inválido/i);
  });

  it('debería listar solo plantillas del consultorio autenticado', async () => {
    const repo = new InMemoryClinicTemplateRepository([
      makeTemplate(),
      makeTemplate({
        id: '00000000-0000-4000-8000-000000000012',
        clinic_config_id: OTHER_CLINIC_ID,
      }),
    ]);
    const service = new ClinicTemplateService(repo);

    const result = await service.listByClinic(CLINIC_ID);

    expect(result.templates).toHaveLength(1);
    expect(result.templates![0].clinic_config_id).toBe(CLINIC_ID);
  });

  it('debería impedir acceder a plantillas de otro consultorio', async () => {
    const service = new ClinicTemplateService(new InMemoryClinicTemplateRepository());

    const result = await service.getById(TEMPLATE_ID, OTHER_CLINIC_ID);
    expect(result.error).toMatch(/no encontrada/i);
  });

  it('debería actualizar nombre y campos', async () => {
    const service = new ClinicTemplateService(new InMemoryClinicTemplateRepository());

    const result = await service.update(TEMPLATE_ID, {
      template_name: 'Consulta personalizada',
      fields: [{ name: 'dolor', label: 'Nivel de dolor', type: 'number' }],
    });

    expect(result.template?.template_name).toBe('Consulta personalizada');
    expect(result.template?.fields[0].name).toBe('dolor');
  });

  it('debería activar una plantilla desactivando las demás del consultorio', async () => {
    const repo = new InMemoryClinicTemplateRepository([
      makeTemplate({ id: '00000000-0000-4000-8000-000000000013', is_active: true }),
      makeTemplate({ id: '00000000-0000-4000-8000-000000000014', is_active: false }),
    ]);
    const spy = jest.spyOn(repo, 'activate');
    const service = new ClinicTemplateService(repo);

    const result = await service.activate('00000000-0000-4000-8000-000000000014', CLINIC_ID);

    expect(result.error).toBeUndefined();
    expect(spy).toHaveBeenCalledWith('00000000-0000-4000-8000-000000000014', CLINIC_ID);
    expect(repo.items.find((t) => t.id === '00000000-0000-4000-8000-000000000013')?.is_active).toBe(false);
    expect(repo.items.find((t) => t.id === '00000000-0000-4000-8000-000000000014')?.is_active).toBe(true);
  });

  it('debería rechazar eliminar una plantilla en uso', async () => {
    const repo = new InMemoryClinicTemplateRepository();
    repo.usages = 1;
    const service = new ClinicTemplateService(repo);

    const result = await service.remove(TEMPLATE_ID, CLINIC_ID);

    expect(result.error).toMatch(/en uso/i);
    expect(repo.items).toHaveLength(1);
  });

  it('debería eliminar una plantilla que no está en uso', async () => {
    const repo = new InMemoryClinicTemplateRepository();
    const service = new ClinicTemplateService(repo);

    const result = await service.remove(TEMPLATE_ID, CLINIC_ID);

    expect(result.error).toBeUndefined();
    expect(repo.items).toHaveLength(0);
  });
});

describe('Clinic templates controllers', () => {
  it('POST debería crear con 201 y derivar el consultorio del token', async () => {
    const service = new ClinicTemplateService(new InMemoryClinicTemplateRepository());
    const res = mockRes();

    await createClinicTemplateController(
      mockReq(service, { body: { template_name: 'Mi consulta', fields: createInput.fields } }),
      res
    );

    expect(res.statusCode).toBe(201);
    expect(res.body.data.template_name).toBe('Mi consulta');
  });

  it('GET debería listar las plantillas del consultorio', async () => {
    const service = new ClinicTemplateService(new InMemoryClinicTemplateRepository());
    const res = mockRes();

    await listClinicTemplatesController(mockReq(service), res);

    expect(res.body.success).toBe(true);
    expect(res.body.data.templates).toHaveLength(1);
  });

  it('POST /:id/activate debería responder 200 y 400 para id inválido', async () => {
    const service = new ClinicTemplateService(new InMemoryClinicTemplateRepository());
    const ok = mockRes();
    await activateClinicTemplateController(mockReq(service, { params: { id: TEMPLATE_ID } }), ok);
    expect(ok.body.success).toBe(true);

    const bad = mockRes();
    await activateClinicTemplateController(mockReq(service, { params: { id: 'bad' } }), bad);
    expect(bad.statusCode).toBe(400);
  });

  it('DELETE /:id debería responder 409 si la plantilla está en uso', async () => {
    const repo = new InMemoryClinicTemplateRepository();
    repo.usages = 1;
    const service = new ClinicTemplateService(repo);
    const res = mockRes();

    await deleteClinicTemplateController(mockReq(service, { params: { id: TEMPLATE_ID } }), res);

    expect(res.statusCode).toBe(409);
  });

  it('GET /:id debería responder 404 si no existe', async () => {
    const service = new ClinicTemplateService(new InMemoryClinicTemplateRepository());
    const res = mockRes();

    await getClinicTemplateController(
      mockReq(service, { params: { id: '00000000-0000-4000-8000-000000000099' } }),
      res
    );

    expect(res.statusCode).toBe(404);
  });

  it('PUT /:id debería responder 200 con los cambios', async () => {
    const service = new ClinicTemplateService(new InMemoryClinicTemplateRepository());
    const res = mockRes();

    await updateClinicTemplateController(
      mockReq(service, {
        params: { id: TEMPLATE_ID },
        body: { template_name: 'Renombrada' },
      }),
      res
    );

    expect(res.body.data.template_name).toBe('Renombrada');
  });
});
