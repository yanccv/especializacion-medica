/**
 * Servicio de plantillas personalizadas del consultorio
 * Medical-System — Consultorio Médico Especializado (Venezuela)
 *
 * Principio SRP: valida reglas de negocio y delega el acceso a datos.
 * Principio DIP: depende de IClinicTemplateRepository.
 */

import { IClinicTemplateRepository } from './clinic-templates.repository.interface';
import {
  ClinicConsultationTemplate,
  CreateClinicTemplateInput,
  UpdateClinicTemplateInput,
} from './clinic-templates.types';

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

type Result = {
  template?: ClinicConsultationTemplate;
  templates?: ClinicConsultationTemplate[];
  error?: string;
};

export class ClinicTemplateService {
  constructor(private readonly repository: IClinicTemplateRepository) {}

  /** Crea una plantilla derivada de una base del sistema. */
  async create(input: CreateClinicTemplateInput): Promise<Result> {
    if (!UUID_REGEX.test((input.clinic_config_id || '').trim())) {
      return { error: 'ID de consultorio inválido' };
    }
    if (!input.template_name || input.template_name.trim().length < 2) {
      return { error: 'Nombre de plantilla es requerido' };
    }
    if (!Array.isArray(input.fields) || input.fields.length === 0) {
      return { error: 'La plantilla debe tener al menos un campo' };
    }
    if (
      input.base_template_id &&
      !UUID_REGEX.test(input.base_template_id.trim())
    ) {
      return { error: 'ID de plantilla base inválido' };
    }

    const clinicConfigId = input.clinic_config_id.trim();
    const hasActive = await this.repository.hasActive(clinicConfigId);
    const shouldActivate = input.is_active === true || !hasActive;

    // Se crea inactiva y se activa después para no violar el índice único
    // de "una plantilla activa por consultorio".
    const created = await this.repository.create({
      ...input,
      clinic_config_id: clinicConfigId,
      template_name: input.template_name.trim(),
      is_active: false,
    });

    if (shouldActivate) {
      await this.repository.activate(created.id, clinicConfigId);
    }

    const template =
      (await this.repository.findById(created.id)) ?? created;
    return { template: { ...template, is_active: shouldActivate } };
  }

  /** Lista las plantillas del consultorio indicado. */
  async listByClinic(clinicConfigId: string): Promise<Result> {
    if (!UUID_REGEX.test((clinicConfigId || '').trim())) {
      return { error: 'ID de consultorio inválido' };
    }
    const templates = await this.repository.listByClinic(clinicConfigId.trim());
    return { templates };
  }

  /** Obtiene una plantilla, solo si pertenece al consultorio. */
  async getById(id: string, clinicConfigId?: string): Promise<Result> {
    const validatedId = this.validateId(id);
    if (validatedId.error) return validatedId;

    const template = await this.repository.findById(validatedId.id!);
    if (!template || (clinicConfigId && template.clinic_config_id !== clinicConfigId)) {
      return { error: 'Plantilla no encontrada' };
    }
    return { template };
  }

  /** Actualiza nombre, campos o especialidad de una plantilla. */
  async update(
    id: string,
    input: UpdateClinicTemplateInput,
    clinicConfigId?: string
  ): Promise<Result> {
    const validatedId = this.validateId(id);
    if (validatedId.error) return validatedId;

    if (input.template_name !== undefined && input.template_name.trim().length < 2) {
      return { error: 'Nombre de plantilla es requerido' };
    }
    if (input.fields !== undefined && !Array.isArray(input.fields)) {
      return { error: 'Campos inválidos' };
    }
    if (
      input.template_name === undefined &&
      input.fields === undefined &&
      input.specialty_id === undefined
    ) {
      return { error: 'No hay cambios para actualizar' };
    }

    const existing = await this.repository.findById(validatedId.id!);
    if (!existing || (clinicConfigId && existing.clinic_config_id !== clinicConfigId)) {
      return { error: 'Plantilla no encontrada' };
    }

    const template = await this.repository.update(validatedId.id!, input);
    return { template: template ?? undefined };
  }

  /** Activa una plantilla y desactiva las demás del consultorio. */
  async activate(id: string, clinicConfigId: string): Promise<Result> {
    const validatedId = this.validateId(id);
    if (validatedId.error) return validatedId;
    if (!UUID_REGEX.test((clinicConfigId || '').trim())) {
      return { error: 'ID de consultorio inválido' };
    }

    const existing = await this.repository.findById(validatedId.id!);
    if (!existing || existing.clinic_config_id !== clinicConfigId.trim()) {
      return { error: 'Plantilla no encontrada' };
    }

    await this.repository.activate(validatedId.id!, clinicConfigId.trim());
    return {};
  }

  /** Elimina una plantilla siempre que no esté usada por consultas. */
  async remove(id: string, clinicConfigId?: string): Promise<Result> {
    const validatedId = this.validateId(id);
    if (validatedId.error) return validatedId;

    const existing = await this.repository.findById(validatedId.id!);
    if (!existing || (clinicConfigId && existing.clinic_config_id !== clinicConfigId)) {
      return { error: 'Plantilla no encontrada' };
    }

    const usages = await this.repository.countUsages(validatedId.id!);
    if (usages > 0) {
      return { error: 'La plantilla está en uso y no puede eliminarse' };
    }

    await this.repository.remove(validatedId.id!);
    return {};
  }

  private validateId(id: string): { id?: string; error?: string } {
    const normalized = (id || '').trim();
    if (!normalized) return { error: 'ID de plantilla es requerido' };
    if (!UUID_REGEX.test(normalized)) return { error: 'ID de plantilla inválido' };
    return { id: normalized };
  }
}
