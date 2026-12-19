/**
 * Servicio de tipos de receta
 * Medical-System — Consultorio Médico Especializado (Venezuela)
 */

import { IPrescriptionTypeRepository } from './prescription-types.repository.interface';
import { PrescriptionType } from './prescription-types.types';

type Result<T> = { error?: string } & T;

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export class PrescriptionTypeService {
  constructor(private readonly repository: IPrescriptionTypeRepository) {}

  async list(includeInactive = false): Promise<PrescriptionType[]> {
    return this.repository.list({ includeInactive: includeInactive === true });
  }

  async getById(id: string): Promise<Result<{ type: PrescriptionType | null }>> {
    const normalized = (id || '').trim();
    if (!normalized) return { type: null, error: 'ID de tipo de receta es requerido' };
    if (!UUID_REGEX.test(normalized)) return { type: null, error: 'ID de tipo de receta inválido' };
    const type = await this.repository.findById(normalized);
    if (!type) return { type: null, error: 'Tipo de receta no encontrado' };
    return { type };
  }

  async getByCode(code: string): Promise<Result<{ type: PrescriptionType | null }>> {
    const normalized = (code || '').trim().toUpperCase();
    if (!normalized) return { type: null, error: 'El código de tipo de receta es requerido' };
    const type = await this.repository.findByCode(normalized);
    if (!type) return { type: null, error: 'Tipo de receta no encontrado' };
    return { type };
  }
}
