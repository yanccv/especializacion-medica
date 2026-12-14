/**
 * Interfaz del repositorio de especialidades
 *
 * Principio DIP: el servicio depende de esta abstracción.
 * Principio ISP: solo expone lecturas del catálogo base.
 * Principio LSP: cualquier implementación es sustituible.
 */

import { Specialty, SpecialtyFilters, SpecialtyListResult } from './specialties.types';

export interface ISpecialtyRepository {
  list(filters: SpecialtyFilters): Promise<SpecialtyListResult>;
  findById(id: string): Promise<Specialty | null>;
  findByCode(code: string): Promise<Specialty | null>;
}
