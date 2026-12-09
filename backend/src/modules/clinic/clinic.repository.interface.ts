/**
 * Interfaz del repositorio de configuración del consultorio
 * 
 * Principio DIP: Los servicios dependen de esta abstracción, no de una implementación concreta.
 * Principio ISP: Solo expone los métodos necesarios para clinic_config, no métodos genéricos.
 * Principio LSP: Cualquier implementación de esta interfaz es sustituible sin romper el sistema.
 */

import { ClinicConfig, CreateClinicConfigInput, UpdateClinicConfigInput } from './clinic.types';

export interface IClinicConfigRepository {
  /**
   * Busca la configuración activa del consultorio por su ID
   */
  findById(id: string): Promise<ClinicConfig | null>;

  /**
   * Busca la configuración activa del consultorio (debería haber una sola activa)
   */
  findActive(): Promise<ClinicConfig | null>;

  /**
   * Crea una nueva configuración de consultorio
   */
  create(input: CreateClinicConfigInput): Promise<ClinicConfig>;

  /**
   * Actualiza la configuración existente
   */
  update(id: string, input: UpdateClinicConfigInput): Promise<ClinicConfig | null>;

  /**
   * Desactiva (soft delete) la configuración
   */
  deactivate(id: string): Promise<boolean>;

  /**
   * Valida si el RIF ya está registrado en otro consultorio
   */
  rifExists(rif: string, excludeId?: string): Promise<boolean>;
}