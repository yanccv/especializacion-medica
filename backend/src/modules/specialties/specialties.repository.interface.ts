/**
 * Interfaz del repositorio de especialidades
 *
 * Principio DIP: el servicio depende de esta abstracción.
 * Principio ISP: expone lecturas y administración del catálogo.
 * Principio LSP: cualquier implementación es sustituible.
 */

import {
  Specialty,
  SpecialtyFilters,
  SpecialtyListResult,
  CreateSpecialtyInput,
  UpdateSpecialtyInput,
} from './specialties.types';

export interface ISpecialtyRepository {
  list(filters: SpecialtyFilters): Promise<SpecialtyListResult>;
  findById(id: string): Promise<Specialty | null>;
  findByCode(code: string): Promise<Specialty | null>;
  create(input: CreateSpecialtyInput): Promise<Specialty>;
  update(id: string, input: UpdateSpecialtyInput): Promise<Specialty | null>;
}
