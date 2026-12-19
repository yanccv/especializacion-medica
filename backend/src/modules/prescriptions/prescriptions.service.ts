/**
 * Servicio de recetas
 * Medical-System — Consultorio Médico Especializado (Venezuela)
 */

import { IPrescriptionRepository } from './prescriptions.repository.interface';
import { IMedicationRepository } from '../medications/medications.repository.interface';
import { IPrescriptionTypeRepository } from '../prescription-types/prescription-types.repository.interface';
import { IPatientRepository } from '../patients/patients.repository.interface';
import { evaluatePrescriptionAlerts, PrescriptionAlert, PrescriptionAlertMedication } from './prescriptions.alerts';
import {
  CreatePrescriptionInput,
  PrescriptionDetail,
  PrescriptionFilters,
  PrescriptionListResult,
} from './prescriptions.types';

type Result<T> = { error?: string; alerts?: PrescriptionAlert[] } & T;

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export class PrescriptionService {
  constructor(
    private readonly repository: IPrescriptionRepository,
    private readonly medicationRepository: IMedicationRepository,
    private readonly prescriptionTypeRepository: IPrescriptionTypeRepository,
    private readonly patientRepository: Pick<IPatientRepository, 'findById'>
  ) {}

  async list(filters: PrescriptionFilters = {}): Promise<PrescriptionListResult> {
    if (filters.limit !== undefined && (!Number.isInteger(filters.limit) || filters.limit < 0)) {
      throw new Error('El límite debe ser un entero positivo');
    }
    if (filters.offset !== undefined && (!Number.isInteger(filters.offset) || filters.offset < 0)) {
      throw new Error('El offset debe ser un entero positivo');
    }
    return this.repository.list(filters);
  }

  async getById(id: string): Promise<Result<{ prescription: PrescriptionDetail | null }>> {
    const normalized = (id || '').trim();
    if (!UUID_REGEX.test(normalized)) return { prescription: null, error: 'ID de receta inválido' };
    const prescription = await this.repository.findById(normalized);
    if (!prescription) return { prescription: null, error: 'Receta no encontrada' };
    return { prescription };
  }

  async create(input: CreatePrescriptionInput): Promise<Result<{ prescription: PrescriptionDetail | null }>> {
    const patientId = (input.patient_id || '').trim();
    const doctorId = (input.doctor_id || '').trim();
    const typeId = (input.prescription_type_id || '').trim();
    const consultationId = (input.consultation_id || '').trim() || null;

    if (!UUID_REGEX.test(patientId)) return { prescription: null, error: 'ID de paciente inválido' };
    if (!UUID_REGEX.test(doctorId)) return { prescription: null, error: 'ID de médico inválido' };
    if (!UUID_REGEX.test(typeId)) return { prescription: null, error: 'ID de tipo de receta inválido' };
    if (consultationId && !UUID_REGEX.test(consultationId)) return { prescription: null, error: 'ID de consulta inválido' };
    if (!Array.isArray(input.items) || input.items.length === 0) {
      return { prescription: null, error: 'La receta debe tener al menos un medicamento' };
    }

    const patient = await this.patientRepository.findById(patientId);
    if (!patient) return { prescription: null, error: 'Paciente no encontrado' };

    const type = await this.prescriptionTypeRepository.findById(typeId);
    if (!type || !type.is_active) return { prescription: null, error: 'Tipo de receta no encontrado o inactivo' };

    const items = [] as any[];
    const alertMedications: PrescriptionAlertMedication[] = [];
    for (const item of input.items) {
      const medicationId = (item.medication_id || '').trim();
      if (!UUID_REGEX.test(medicationId)) return { prescription: null, error: 'ID de medicamento inválido' };
      const dosage = (item.dosage || '').trim();
      const route = (item.route || '').trim();
      const frequency = (item.frequency || '').trim();
      if (!dosage || !route || !frequency) {
        return { prescription: null, error: 'Cada medicamento requiere dosis, vía y frecuencia' };
      }
      const medication = await this.medicationRepository.findById(medicationId);
      if (!medication || !medication.is_active) {
        return { prescription: null, error: `Medicamento no encontrado o inactivo (${medicationId})` };
      }
      alertMedications.push({
        medication_id: medication.id,
        dcn: medication.dcn,
        brand_name: medication.brand_name,
      });
      items.push({
        medication_id: medication.id,
        medication_name: medication.dcn,
        dcn: medication.dcn,
        dosage,
        route,
        frequency,
        duration_days: item.duration_days ?? null,
        quantity: item.quantity ?? null,
        refills: item.refills ?? 0,
        instructions: item.instructions?.trim() || null,
      });
    }

    const alerts = evaluatePrescriptionAlerts(patient.allergies, alertMedications);
    const contraindication = alerts.find((alert) => alert.severity === 'contraindicated');
    if (contraindication) {
      return { prescription: null, alerts, error: `No se puede emitir la receta: ${contraindication.message}` };
    }

    const prescription = await this.repository.create({
      consultation_id: consultationId,
      patient_id: patientId,
      doctor_id: doctorId,
      prescription_type_id: typeId,
      diagnosis_summary: input.diagnosis_summary?.trim() || null,
      instructions: input.instructions?.trim() || null,
      valid_until: input.valid_until || null,
      max_renewals: input.max_renewals ?? type.max_renewals ?? 0,
      items,
    });
    return { prescription, alerts };
  }
}
