/**
 * Servicio de pacientes — Lógica de negocio
 * Medical-System — Consultorio Médico Especializado (Venezuela)
 * 
 * Principio SRP: Solo maneja reglas de negocio de pacientes.
 * Principio DIP: Depende de IPatientRepository (abstracción).
 * Principio OCP: Se pueden agregar nuevas reglas de validación sin modificar el servicio.
 */

import { IPatientRepository } from './patients.repository.interface';
import {
  CreatePatientInput,
  UpdatePatientInput,
  PatientResult,
  PatientFilters,
  PatientListResult,
} from './patients.types';

export class PatientService {
  constructor(private readonly repository: IPatientRepository) {}

  /**
   * Obtiene un paciente por su ID
   */
  async getPatientById(id: string): Promise<PatientResult> {
    try {
      if (!id) {
        return { patient: null, error: 'ID de paciente es requerido' };
      }

      const patient = await this.repository.findById(id);
      if (!patient) {
        return { patient: null, error: 'Paciente no encontrado' };
      }

      return { patient };
    } catch (error: any) {
      return { patient: null, error: error.message };
    }
  }

  /**
   * Obtiene un paciente por su cédula venezolana
   */
  async getPatientByCedula(
    cedula_type: string,
    cedula_number: string
  ): Promise<PatientResult> {
    try {
      if (!cedula_type || !cedula_number) {
        return { patient: null, error: 'Tipo y número de cédula son requeridos' };
      }

      const patient = await this.repository.findByCedula(
        cedula_type,
        cedula_number
      );
      if (!patient) {
        return { patient: null, error: 'Paciente no encontrado' };
      }

      return { patient };
    } catch (error: any) {
      return { patient: null, error: error.message };
    }
  }

  /**
   * Crea un nuevo paciente
   * Valida que la cédula no esté duplicada y que se capture el consentimiento
   */
  async createPatient(input: CreatePatientInput): Promise<PatientResult> {
    // Validar campos requeridos
    if (!input.cedula_type || !input.cedula_number) {
      return {
        patient: null,
        error: 'Tipo y número de cédula son requeridos',
      };
    }

    if (!input.first_name || !input.last_name) {
      return {
        patient: null,
        error: 'Nombres y apellidos son requeridos',
      };
    }

    if (!input.birth_date) {
      return {
        patient: null,
        error: 'Fecha de nacimiento es requerida',
      };
    }

    // Validar consentimiento de tratamiento de datos (Ley de Protección de Datos Personales)
    if (!input.consent_data_processing) {
      return {
        patient: null,
        error: 'El consentimiento de tratamiento de datos personales es obligatorio',
      };
    }

    // Validar que la cédula no exista ya
    const cedulaExists = await this.repository.cedulaExists(
      input.cedula_type,
      input.cedula_number
    );
    if (cedulaExists) {
      return {
        patient: null,
        error: 'Ya existe un paciente con esta cédula',
      };
    }

    try {
      const patient = await this.repository.create({
        ...input,
        first_name: input.first_name.trim(),
        last_name: input.last_name.trim(),
        consent_data_processing: input.consent_data_processing ?? false,
        consent_marketing: input.consent_marketing ?? false,
        consent_whatsapp: input.consent_whatsapp ?? false,
      });
      return { patient };
    } catch (error: any) {
      return { patient: null, error: error.message };
    }
  }

  /**
   * Actualiza un paciente existente
   */
  async updatePatient(
    id: string,
    input: UpdatePatientInput
  ): Promise<PatientResult> {
    // Verificar que el paciente exista
    const existing = await this.repository.findById(id);
    if (!existing) {
      return { patient: null, error: 'Paciente no encontrado' };
    }

    try {
      const patient = await this.repository.update(id, {
        ...input,
        first_name: input.first_name?.trim(),
        last_name: input.last_name?.trim(),
      });
      if (!patient) {
        return { patient: null, error: 'No se pudo actualizar el paciente' };
      }
      return { patient };
    } catch (error: any) {
      return { patient: null, error: error.message };
    }
  }

  /**
   * Desactiva un paciente (soft delete)
   */
  async deactivatePatient(id: string): Promise<{ success: boolean; error?: string }> {
    try {
      const existing = await this.repository.findById(id);
      if (!existing) {
        return { success: false, error: 'Paciente no encontrado' };
      }

      const deactivated = await this.repository.deactivate(id);
      if (!deactivated) {
        return { success: false, error: 'No se pudo desactivar el paciente' };
      }

      return { success: true };
    } catch (error: any) {
      return { success: false, error: error.message };
    }
  }

  /**
   * Lista pacientes con filtros y paginación
   */
  async listPatients(filters: PatientFilters): Promise<PatientListResult> {
    return this.repository.list(filters);
  }
}