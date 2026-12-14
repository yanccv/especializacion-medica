/**
 * Servicio del catálogo de especialidades — Lógica de negocio
 * Medical-System — Consultorio Médico Especializado (Venezuela)
 *
 * Principio SRP: solo valida y normaliza las reglas del catálogo.
 * Principio DIP: depende de ISpecialtyRepository (abstracción).
 */

import { ISpecialtyRepository } from './specialties.repository.interface';
import { Specialty, SpecialtyFilters, SpecialtyListResult } from './specialties.types';

export { normalizeSpecialtyConfig } from './specialties.config';

type Result<T> = { error?: string } & T;

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export class SpecialtyService {
  constructor(private readonly repository: ISpecialtyRepository) {}

  /**
   * Lista el catálogo activo (o completo si se solicita), de forma paginada.
   */
  async listSpecialties(filters: SpecialtyFilters = {}): Promise<SpecialtyListResult> {
    const limit = filters.limit;
    const offset = filters.offset;

    if (limit !== undefined && (!Number.isInteger(limit) || limit < 0)) {
      throw new Error('El límite debe ser un entero positivo');
    }
    if (offset !== undefined && (!Number.isInteger(offset) || offset < 0)) {
      throw new Error('El offset debe ser un entero positivo');
    }

    return this.repository.list({
      search: filters.search?.trim() || undefined,
      includeInactive: filters.includeInactive === true,
      limit,
      offset,
    });
  }

  /**
   * Obtiene una especialidad por su identificador.
   */
  async getSpecialtyById(
    id: string
  ): Promise<Result<{ specialty: Specialty | null }>> {
    const normalized = (id || '').trim();
    if (!normalized) {
      return { specialty: null, error: 'ID de especialidad es requerido' };
    }
    if (!UUID_REGEX.test(normalized)) {
      return { specialty: null, error: 'ID de especialidad inválido' };
    }

    const specialty = await this.repository.findById(normalized);
    if (!specialty) {
      return { specialty: null, error: 'Especialidad no encontrada' };
    }
    return { specialty };
  }

  /**
   * Obtiene una especialidad por su código (MG, CAR, PED...).
   */
  async getSpecialtyByCode(
    code: string
  ): Promise<Result<{ specialty: Specialty | null }>> {
    const normalized = (code || '').trim().toUpperCase();
    if (!normalized) {
      return { specialty: null, error: 'Código de especialidad es requerido' };
    }

    const specialty = await this.repository.findByCode(normalized);
    if (!specialty) {
      return { specialty: null, error: 'Especialidad no encontrada' };
    }
    return { specialty };
  }
}
