/**
 * Servicio de plantillas de recordatorio según especialidad
 * Medical-System — Consultorio Médico Especializado (Venezuela)
 *
 * Principio SRP: validación y orquestación de plantillas de recordatorio.
 */

import { SpecialtyRepository } from '../specialties/specialties.repository';
import { ReminderTemplateRepository, ReminderTemplatesFilter } from './reminder-templates.repository';
import {
  normalizeReminderTemplateInput,
  renderReminderTemplate,
  ReminderInput,
  ReminderTemplateInput,
  resolveReminderTemplate,
} from './reminder-templates.helpers';

export class ReminderTemplateService {
  constructor(
    private readonly repository: ReminderTemplateRepository,
    private readonly specialtyRepository: SpecialtyRepository
  ) {}

  async list(filters: ReminderTemplatesFilter = {}) {
    return { templates: await this.repository.list(filters) };
  }

  async save(input: ReminderTemplateInput) {
    try {
      const normalized = normalizeReminderTemplateInput(input);
      const specialty = await this.specialtyRepository.findById(normalized.specialty_id);
      if (!specialty) {
        return { template: null, error: 'Especialidad no encontrada' };
      }
      const template = await this.repository.upsert(normalized);
      return { template };
    } catch (error: any) {
      return { template: null, error: error.message };
    }
  }

  async restoreDefaults(specialtyId: string) {
    const specialty = await this.specialtyRepository.findById(specialtyId);
    if (!specialty) {
      return { templates: [], error: 'Especialidad no encontrada' };
    }
    const templates = await this.repository.restoreDefaults(specialtyId);
    return { templates };
  }

  /** Resuelve y renderiza el mensaje de recordatorio para una cita. */
  async resolveAndRender(input: ReminderInput) {
    try {
      const templates = await this.repository.list({
        channel: input.channel ?? 'whatsapp',
        stage: input.stage,
      });
      const template = resolveReminderTemplate(
        input.specialty_id ?? null,
        input.stage,
        input.channel ?? 'whatsapp',
        templates
      );
      if (!template) {
        return { rendered: null, error: 'No hay plantilla activa para esta etapa y canal' };
      }
      const rendered = renderReminderTemplate(template.body_template, input.variables);
      return {
        rendered: {
          template_id: template.id,
          specialty_id: template.specialty_id,
          stage: template.reminder_stage,
          channel: template.channel,
          whatsapp_template_name: template.whatsapp_template_name,
          body: rendered.body,
          missing_variables: rendered.missingVariables,
        },
      };
    } catch (error: any) {
      return { rendered: null, error: error.message };
    }
  }
}
