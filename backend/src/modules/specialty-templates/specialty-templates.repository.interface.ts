/**
 * Interfaz del repositorio de plantillas base
 *
 * Principio DIP: el servicio depende de esta abstracción.
 * Principio ISP: solo lecturas del catálogo del sistema.
 */

import { SpecialtyTemplate } from './specialty-templates.types';

export interface ISpecialtyTemplateRepository {
  listBySpecialtyId(specialtyId: string): Promise<SpecialtyTemplate[]>;
  findById(id: string): Promise<SpecialtyTemplate | null>;
}
