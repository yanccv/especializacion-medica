/**
 * Servicio del catálogo de especialidades — Lógica de negocio
 * Medical-System — Consultorio Médico Especializado (Venezuela)
 *
 * Principio SRP: solo valida y normaliza las reglas del catálogo.
 * Principio DIP: depende de ISpecialtyRepository (abstracción).
 */

import { ISpecialtyRepository } from './specialties.repository.interface';
import {
  Specialty,
  SpecialtyFilters,
  SpecialtyListResult,
  CreateSpecialtyInput,
  UpdateSpecialtyInput,
} from './specialties.types';
import { normalizeSpecialtyConfig } from './specialties.config';

export { normalizeSpecialtyConfig } from './specialties.config';

type Result<T> = { error?: string } & T;

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const CODE_REGEX = /^[A-Z0-9]{2,10}$/;

export class SpecialtyService {
  constructor(private readonly repository: ISpecialtyRepository) {}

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

  async getSpecialtyById(id: string): Promise<Result<{ specialty: Specialty | null }>> {
    const normalized = (id || '').trim();
    if (!normalized) return { specialty: null, error: 'ID de especialidad es requerido' };
    if (!UUID_REGEX.test(normalized)) return { specialty: null, error: 'ID de especialidad inválido' };

    const specialty = await this.repository.findById(normalized);
    if (!specialty) return { specialty: null, error: 'Especialidad no encontrada' };
    return { specialty };
  }

  async getSpecialtyByCode(code: string): Promise<Result<{ specialty: Specialty | null }>> {
    const normalized = (code || '').trim().toUpperCase();
    if (!normalized) return { specialty: null, error: 'Código de especialidad es requerido' };

    const specialty = await this.repository.findByCode(normalized);
    if (!specialty) return { specialty: null, error: 'Especialidad no encontrada' };
    return { specialty };
  }

  async createSpecialty(input: CreateSpecialtyInput): Promise<Result<{ specialty: Specialty | null }>> {
    const code = (input.code || '').trim().toUpperCase();
    const name = (input.name || '').trim();

    if (!code) return { specialty: null, error: 'El código de especialidad es requerido' };
    if (!CODE_REGEX.test(code)) return { specialty: null, error: 'El código debe ser alfanumérico (2-10 caracteres)' };
    if (!name) return { specialty: null, error: 'El nombre de especialidad es requerido' };

    const existing = await this.repository.findByCode(code);
    if (existing) return { specialty: null, error: 'Ya existe una especialidad con ese código' };

    const config = normalizeSpecialtyConfig(input.config ?? {});
    if (input.handles_controlled_substances !== undefined) {
      config.handles_controlled = input.handles_controlled_substances;
    }

    const specialty = await this.repository.create({
      code,
      name,
      description: input.description?.trim() || null,
      handles_controlled_substances: input.handles_controlled_substances ?? config.handles_controlled ?? false,
      default_duration_min: input.default_duration_min ?? 30,
      is_active: input.is_active ?? true,
      config,
    });
    return { specialty };
  }

  async updateSpecialty(id: string, input: UpdateSpecialtyInput): Promise<Result<{ specialty: Specialty | null }>> {
    const current = await this.getSpecialtyById(id);
    if (current.error || !current.specialty) return current;

    const data: UpdateSpecialtyInput = { ...input };
    if (input.code !== undefined) {
      const code = input.code.trim().toUpperCase();
      if (!CODE_REGEX.test(code)) return { specialty: null, error: 'El código debe ser alfanumérico (2-10 caracteres)' };
      const existing = await this.repository.findByCode(code);
      if (existing && existing.id !== id) return { specialty: null, error: 'Ya existe una especialidad con ese código' };
      data.code = code;
    }
    if (input.name !== undefined) {
      const name = input.name.trim();
      if (!name) return { specialty: null, error: 'El nombre de especialidad es requerido' };
      data.name = name;
    }
    if (input.description !== undefined) data.description = input.description?.trim() || null;
    if (input.config !== undefined || input.handles_controlled_substances !== undefined) {
      const base = input.config ? { ...current.specialty.config, ...input.config } : { ...current.specialty.config };
      if (input.handles_controlled_substances !== undefined) {
        base.handles_controlled = input.handles_controlled_substances;
      }
      data.config = normalizeSpecialtyConfig(base);
    }

    const specialty = await this.repository.update(id, data);
    if (!specialty) return { specialty: null, error: 'Especialidad no encontrada' };
    return { specialty };
  }
}
