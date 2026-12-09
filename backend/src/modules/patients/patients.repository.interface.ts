/**
 * Interfaz del repositorio de pacientes
 * 
 * Principio DIP: Los servicios dependen de esta abstracción.
 * Principio ISP: Solo expone métodos del dominio de pacientes.
 * Principio LSP: Cualquier implementación es sustituible.
 */

import {
  Patient,
  CreatePatientInput,
  UpdatePatientInput,
  PatientFilters,
  PatientListResult,
} from './patients.types';

export interface IPatientRepository {
  findById(id: string): Promise<Patient | null>;
  findByCedula(cedula_type: string, cedula_number: string): Promise<Patient | null>;
  create(input: CreatePatientInput): Promise<Patient>;
  update(id: string, input: UpdatePatientInput): Promise<Patient | null>;
  deactivate(id: string): Promise<boolean>;
  list(filters: PatientFilters): Promise<PatientListResult>;
  cedulaExists(cedula_type: string, cedula_number: string, excludeId?: string): Promise<boolean>;
}