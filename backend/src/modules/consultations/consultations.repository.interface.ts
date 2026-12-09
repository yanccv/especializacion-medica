/**
 * Interfaz del repositorio de consultas clínicas
 * 
 * Principio DIP: Los servicios dependen de esta abstracción.
 * Principio ISP: Solo expone métodos del dominio de consultas clínicas.
 * Principio LSP: Cualquier implementación es sustituible.
 */

import {
  Consultation,
  CreateConsultationInput,
  UpdateConsultationInput,
  ConsultationFilters,
  ConsultationListResult,
  ConsultationDiagnosis,
  CreateConsultationDiagnosisInput,
} from './consultations.types';

export interface IConsultationRepository {
  findById(id: string): Promise<Consultation | null>;
  findByAppointmentId(appointment_id: string): Promise<Consultation | null>;
  create(input: CreateConsultationInput): Promise<Consultation>;
  update(
    id: string,
    input: UpdateConsultationInput
  ): Promise<Consultation | null>;
  deactivate(id: string): Promise<boolean>;
  list(filters: ConsultationFilters): Promise<ConsultationListResult>;
  signConsultation(
    id: string,
    digital_signature_hash: string
  ): Promise<Consultation | null>;
  addDiagnosis(input: CreateConsultationDiagnosisInput): Promise<ConsultationDiagnosis>;
  getDiagnosesByConsultation(consultation_id: string): Promise<ConsultationDiagnosis[]>;
}