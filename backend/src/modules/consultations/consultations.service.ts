/**
 * Servicio de consultas clínicas — Lógica de negocio
 * Medical-System — Consultorio Médico Especializado (Venezuela)
 * 
 * Principio SRP: Solo maneja reglas de negocio de consultas.
 * Principio DIP: Depende de IConsultationRepository (abstracción).
 * Principio OCP: Se pueden agregar nuevas reglas de validación sin modificar el servicio.
 */

import { IConsultationRepository } from './consultations.repository.interface';
import {
  CreateConsultationInput,
  UpdateConsultationInput,
  ConsultationResult,
  ConsultationFilters,
  ConsultationListResult,
  ConsultationDiagnosis,
  CreateConsultationDiagnosisInput,
} from './consultations.types';

export class ConsultationService {
  constructor(private readonly repository: IConsultationRepository) {}

  /**
   * Obtiene una consulta por su ID
   */
  async getConsultationById(id: string): Promise<ConsultationResult> {
    try {
      if (!id) {
        return { consultation: null, error: 'ID de consulta es requerido' };
      }

      const consultation = await this.repository.findById(id);
      if (!consultation) {
        return { consultation: null, error: 'Consulta no encontrada' };
      }

      return { consultation };
    } catch (error: any) {
      return { consultation: null, error: error.message };
    }
  }

  /**
   * Obtiene una consulta por su ID de cita
   */
  async getConsultationByAppointmentId(
    appointment_id: string
  ): Promise<ConsultationResult> {
    try {
      if (!appointment_id) {
        return {
          consultation: null,
          error: 'ID de cita es requerido',
        };
      }

      const consultation = await this.repository.findByAppointmentId(
        appointment_id
      );
      if (!consultation) {
        return { consultation: null, error: 'Consulta no encontrada' };
      }

      return { consultation };
    } catch (error: any) {
      return { consultation: null, error: error.message };
    }
  }

  /**
   * Crea una nueva consulta clínica
   * Valida que los datos requeridos estén presentes
   */
  async createConsultation(
    input: CreateConsultationInput
  ): Promise<ConsultationResult> {
    // Validar campos requeridos
    if (!input.patient_id) {
      return { consultation: null, error: 'ID de paciente es requerido' };
    }

    if (!input.doctor_id) {
      return { consultation: null, error: 'ID de doctor es requerido' };
    }

    try {
      const consultation = await this.repository.create(input);
      return { consultation };
    } catch (error: any) {
      return { consultation: null, error: error.message };
    }
  }

  /**
   * Actualiza una consulta existente
   * Solo se puede editar si no está firmada
   */
  async updateConsultation(
    id: string,
    input: UpdateConsultationInput
  ): Promise<ConsultationResult> {
    // Verificar que la consulta exista
    const existing = await this.repository.findById(id);
    if (!existing) {
      return { consultation: null, error: 'Consulta no encontrada' };
    }

    // Si la consulta ya está firmada, no se puede editar
    if (existing.signed) {
      return {
        consultation: null,
        error: 'No se puede editar una consulta ya firmada',
      };
    }

    try {
      const consultation = await this.repository.update(id, input);
      if (!consultation) {
        return {
          consultation: null,
          error: 'No se pudo actualizar la consulta',
        };
      }
      return { consultation };
    } catch (error: any) {
      return { consultation: null, error: error.message };
    }
  }

  /**
   * Firma una consulta clínica digitalmente
   * Una vez firmada, no se puede editar
   */
  async signConsultation(
    id: string,
    digital_signature_hash: string
  ): Promise<ConsultationResult> {
    try {
      if (!digital_signature_hash) {
        return {
          consultation: null,
          error: 'Hash de firma digital es requerido',
        };
      }

      const existing = await this.repository.findById(id);
      if (!existing) {
        return { consultation: null, error: 'Consulta no encontrada' };
      }

      if (existing.signed) {
        return {
          consultation: null,
          error: 'La consulta ya está firmada',
        };
      }

      const consultation = await this.repository.signConsultation(
        id,
        digital_signature_hash
      );

      if (!consultation) {
        return { consultation: null, error: 'No se pudo firmar la consulta' };
      }

      return { consultation };
    } catch (error: any) {
      return { consultation: null, error: error.message };
    }
  }

  /**
   * Agrega un diagnóstico CIE-10 a una consulta
   */
  async addDiagnosis(
    input: CreateConsultationDiagnosisInput
  ): Promise<{ diagnosis: ConsultationDiagnosis | null; error?: string }> {
    try {
      if (!input.consultation_id) {
        return {
          diagnosis: null,
          error: 'ID de consulta es requerido',
        };
      }

      if (!input.icd10_code) {
        return {
          diagnosis: null,
          error: 'Código CIE-10 es requerido',
        };
      }

      // Validar formato CIE-10 básico
      const icd10Regex = /^[A-Z][0-9]{2}(\.[0-9]{1,2})?$/;
      if (!icd10Regex.test(input.icd10_code)) {
        return {
          diagnosis: null,
          error: 'Código CIE-10 inválido',
        };
      }

      // Verificar que la consulta exista
      const existing = await this.repository.findById(input.consultation_id);
      if (!existing) {
        return {
          diagnosis: null,
          error: 'Consulta no encontrada',
        };
      }

      // Si se marca como primario, desmarcar los demás
      if (input.is_primary) {
        const diagnoses = await this.repository.getDiagnosesByConsultation(
          input.consultation_id
        );
        const existingPrimary = diagnoses.find((dx) => dx.is_primary);
        if (existingPrimary) {
          return {
            diagnosis: null,
            error: 'La consulta ya tiene un diagnóstico primario',
          };
        }
      }

      const diagnosis = await this.repository.addDiagnosis(input);
      return { diagnosis };
    } catch (error: any) {
      return { diagnosis: null, error: error.message };
    }
  }

  /**
   * Obtiene los diagnósticos de una consulta
   */
  async getDiagnoses(
    consultation_id: string
  ): Promise<{ diagnoses: ConsultationDiagnosis[]; error?: string }> {
    try {
      const diagnoses = await this.repository.getDiagnosesByConsultation(
        consultation_id
      );
      return { diagnoses };
    } catch (error: any) {
      return { diagnoses: [], error: error.message };
    }
  }

  /**
   * Lista consultas con filtros y paginación
   */
  async listConsultations(
    filters: ConsultationFilters
  ): Promise<ConsultationListResult> {
    return this.repository.list(filters);
  }
}