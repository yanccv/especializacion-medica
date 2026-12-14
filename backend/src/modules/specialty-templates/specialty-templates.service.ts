/**
 * Servicio de plantillas BASE por especialidad
 * Medical-System — Consultorio Médico Especializado (Venezuela)
 *
 * Principio SRP: valida y delega la lectura al repositorio.
 * Principio DIP: depende de ISpecialtyTemplateRepository.
 */

import { ISpecialtyTemplateRepository } from './specialty-templates.repository.interface';
import { SpecialtyTemplate } from './specialty-templates.types';

export { normalizeTemplateFields } from './specialty-templates.config';

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export class SpecialtyTemplateService {
  constructor(private readonly repository: ISpecialtyTemplateRepository) {}

  /**
   * Lista las plantillas base de una especialidad (solo lectura del sistema).
   */
  async listBaseTemplates(
    specialtyId: string
  ): Promise<{ templates: SpecialtyTemplate[]; error?: string }> {
    const normalized = (specialtyId || '').trim();
    if (!normalized) {
      return { templates: [], error: 'ID de especialidad es requerido' };
    }
    if (!UUID_REGEX.test(normalized)) {
      return { templates: [], error: 'ID de especialidad inválido' };
    }

    const templates = await this.repository.listBySpecialtyId(normalized);
    return { templates };
  }
}
