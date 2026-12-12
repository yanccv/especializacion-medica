/**
 * Implementación del repositorio de consultas clínicas
 * Medical-System — Consultorio Médico Especializado (Venezuela)
 * 
 * Principio SRP: Solo maneja acceso a datos de consultas.
 * Principio DIP: Implementa IConsultationRepository (abstracción).
 * Principio LSP: Puede ser sustituida por cualquier otra implementación.
 */

import { Pool } from 'pg';
import {
  IConsultationRepository,
  Consultation,
  CreateConsultationInput,
  UpdateConsultationInput,
  ConsultationFilters,
  ConsultationListResult,
  ConsultationDiagnosis,
  CreateConsultationDiagnosisInput,
} from './consultations.types';

export class ConsultationRepository implements IConsultationRepository {
  constructor(private readonly pool: Pool) {}

  async findById(id: string): Promise<Consultation | null> {
    const query = `
      SELECT id, appointment_id, patient_id, doctor_id,
             clinic_consultation_template_id, consultation_date,
             chief_complaint, history_present_illness, past_medical_history,
             family_history, social_history, physical_exam, vital_signs,
             custom_fields_values, treatment_plan, follow_up_instructions,
             medical_leave_days, medical_leave_start, medical_leave_end,
             signed, signed_at, digital_signature_hash,
             created_at, updated_at
      FROM consultations
      WHERE id = $1
    `;
    const result = await this.pool.query(query, [id]);
    if (result.rows.length === 0) return null;
    return this.mapRowToConsultation(result.rows[0]);
  }

  async findByAppointmentId(appointment_id: string): Promise<Consultation | null> {
    const query = `
      SELECT id, appointment_id, patient_id, doctor_id,
             clinic_consultation_template_id, consultation_date,
             chief_complaint, history_present_illness, past_medical_history,
             family_history, social_history, physical_exam, vital_signs,
             custom_fields_values, treatment_plan, follow_up_instructions,
             medical_leave_days, medical_leave_start, medical_leave_end,
             signed, signed_at, digital_signature_hash,
             created_at, updated_at
      FROM consultations
      WHERE appointment_id = $1
    `;
    const result = await this.pool.query(query, [appointment_id]);
    if (result.rows.length === 0) return null;
    return this.mapRowToConsultation(result.rows[0]);
  }

  async create(input: CreateConsultationInput): Promise<Consultation> {
    const query = `
      INSERT INTO consultations (
        appointment_id, patient_id, doctor_id,
        clinic_consultation_template_id, chief_complaint,
        history_present_illness, past_medical_history, family_history,
        social_history, physical_exam, vital_signs, custom_fields_values,
        treatment_plan, follow_up_instructions, medical_leave_days,
        medical_leave_start, medical_leave_end
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17)
      RETURNING id, appointment_id, patient_id, doctor_id,
                clinic_consultation_template_id, consultation_date,
                chief_complaint, history_present_illness, past_medical_history,
                family_history, social_history, physical_exam, vital_signs,
                custom_fields_values, treatment_plan, follow_up_instructions,
                medical_leave_days, medical_leave_start, medical_leave_end,
                signed, signed_at, digital_signature_hash,
                created_at, updated_at
    `;
    const consultationDate =
      input.consultation_date instanceof Date
        ? input.consultation_date.toISOString()
        : new Date().toISOString();

    const values = [
      input.appointment_id ?? null,
      input.patient_id,
      input.doctor_id,
      input.clinic_consultation_template_id ?? null,
      input.chief_complaint ?? null,
      input.history_present_illness ?? null,
      input.past_medical_history ?? null,
      input.family_history ?? null,
      input.social_history ?? null,
      input.physical_exam ?? null,
      input.vital_signs ? JSON.stringify(input.vital_signs) : '{}',
      input.custom_fields_values ? JSON.stringify(input.custom_fields_values) : '{}',
      input.treatment_plan ?? null,
      input.follow_up_instructions ?? null,
      input.medical_leave_days ?? 0,
      input.medical_leave_start
        ? new Date(input.medical_leave_start).toISOString()
        : null,
      input.medical_leave_end
        ? new Date(input.medical_leave_end).toISOString()
        : null,
    ];

    const result = await this.pool.query(query, values);
    return this.mapRowToConsultation(result.rows[0]);
  }

  async update(
    id: string,
    input: UpdateConsultationInput
  ): Promise<Consultation | null> {
    const fields: string[] = [];
    const values: any[] = [];
    let paramIndex = 1;

    if (input.chief_complaint !== undefined) {
      fields.push(`chief_complaint = $${paramIndex++}`);
      values.push(input.chief_complaint);
    }
    if (input.history_present_illness !== undefined) {
      fields.push(`history_present_illness = $${paramIndex++}`);
      values.push(input.history_present_illness);
    }
    if (input.past_medical_history !== undefined) {
      fields.push(`past_medical_history = $${paramIndex++}`);
      values.push(input.past_medical_history);
    }
    if (input.family_history !== undefined) {
      fields.push(`family_history = $${paramIndex++}`);
      values.push(input.family_history);
    }
    if (input.social_history !== undefined) {
      fields.push(`social_history = $${paramIndex++}`);
      values.push(input.social_history);
    }
    if (input.physical_exam !== undefined) {
      fields.push(`physical_exam = $${paramIndex++}`);
      values.push(input.physical_exam);
    }
    if (input.vital_signs !== undefined) {
      fields.push(`vital_signs = $${paramIndex++}`);
      values.push(JSON.stringify(input.vital_signs));
    }
    if (input.custom_fields_values !== undefined) {
      fields.push(`custom_fields_values = $${paramIndex++}`);
      values.push(JSON.stringify(input.custom_fields_values));
    }
    if (input.treatment_plan !== undefined) {
      fields.push(`treatment_plan = $${paramIndex++}`);
      values.push(input.treatment_plan);
    }
    if (input.follow_up_instructions !== undefined) {
      fields.push(`follow_up_instructions = $${paramIndex++}`);
      values.push(input.follow_up_instructions);
    }
    if (input.medical_leave_days !== undefined) {
      fields.push(`medical_leave_days = $${paramIndex++}`);
      values.push(input.medical_leave_days);
    }
    if (input.medical_leave_start !== undefined) {
      fields.push(`medical_leave_start = $${paramIndex++}`);
      values.push(
        input.medical_leave_start instanceof Date
          ? input.medical_leave_start.toISOString()
          : input.medical_leave_start
      );
    }
    if (input.medical_leave_end !== undefined) {
      fields.push(`medical_leave_end = $${paramIndex++}`);
      values.push(
        input.medical_leave_end instanceof Date
          ? input.medical_leave_end.toISOString()
          : input.medical_leave_end
      );
    }

    if (fields.length === 0) {
      return this.findById(id);
    }

    fields.push(`updated_at = NOW()`);
    values.push(id);

    const query = `
      UPDATE consultations
      SET ${fields.join(', ')}
      WHERE id = $${paramIndex}
      RETURNING id, appointment_id, patient_id, doctor_id,
                clinic_consultation_template_id, consultation_date,
                chief_complaint, history_present_illness, past_medical_history,
                family_history, social_history, physical_exam, vital_signs,
                custom_fields_values, treatment_plan, follow_up_instructions,
                medical_leave_days, medical_leave_start, medical_leave_end,
                signed, signed_at, digital_signature_hash,
                created_at, updated_at
    `;

    const result = await this.pool.query(query, values);
    if (result.rows.length === 0) return null;
    return this.mapRowToConsultation(result.rows[0]);
  }

  async deactivate(id: string): Promise<boolean> {
    const query = `
      UPDATE consultations
      SET updated_at = NOW()
      WHERE id = $1
      RETURNING id
    `;
    const result = await this.pool.query(query, [id]);
    return result.rows.length > 0;
  }

  async list(filters: ConsultationFilters): Promise<ConsultationListResult> {
    const conditions: string[] = [];
    const values: any[] = [];
    let paramIndex = 1;

    if (filters.patient_id) {
      conditions.push(`patient_id = $${paramIndex++}`);
      values.push(filters.patient_id);
    }
    if (filters.doctor_id) {
      conditions.push(`doctor_id = $${paramIndex++}`);
      values.push(filters.doctor_id);
    }
    if (filters.specialty_id) {
      conditions.push(`doctor_id IN (
        SELECT id FROM users WHERE specialty_id = $${paramIndex++}
      )`);
      values.push(filters.specialty_id);
    }
    if (filters.signed !== undefined) {
      conditions.push(`signed = $${paramIndex++}`);
      values.push(filters.signed);
    }
    if (filters.date_from) {
      conditions.push(`consultation_date >= $${paramIndex++}`);
      values.push(
        filters.date_from instanceof Date
          ? filters.date_from.toISOString()
          : filters.date_from
      );
    }
    if (filters.date_to) {
      conditions.push(`consultation_date <= $${paramIndex++}`);
      values.push(
        filters.date_to instanceof Date
          ? filters.date_to.toISOString()
          : filters.date_to
      );
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    const limit = filters.limit ?? 50;
    const offset = filters.offset ?? 0;

    const countQuery = `
      SELECT COUNT(*)::int AS total
      FROM consultations
      ${whereClause}
    `;
    const countResult = await this.pool.query(countQuery, values);
    const total = countResult.rows[0].total;

    const listQuery = `
      SELECT id, appointment_id, patient_id, doctor_id,
             clinic_consultation_template_id, consultation_date,
             chief_complaint, history_present_illness, past_medical_history,
             family_history, social_history, physical_exam, vital_signs,
             custom_fields_values, treatment_plan, follow_up_instructions,
             medical_leave_days, medical_leave_start, medical_leave_end,
             signed, signed_at, digital_signature_hash,
             created_at, updated_at
      FROM consultations
      ${whereClause}
      ORDER BY consultation_date DESC
      LIMIT $${paramIndex++} OFFSET $${paramIndex++}
    `;
    const listValues = [...values, limit, offset];
    const listResult = await this.pool.query(listQuery, listValues);

    return {
      consultations: listResult.rows.map((row) => this.mapRowToConsultation(row)),
      total,
      limit,
      offset,
    };
  }

  async signConsultation(
    id: string,
    digital_signature_hash: string
  ): Promise<Consultation | null> {
    const query = `
      UPDATE consultations
      signed = TRUE,
      signed_at = NOW(),
      digital_signature_hash = $2,
      updated_at = NOW()
      WHERE id = $1
      RETURNING id, appointment_id, patient_id, doctor_id,
                clinic_consultation_template_id, consultation_date,
                chief_complaint, history_present_illness, past_medical_history,
                family_history, social_history, physical_exam, vital_signs,
                custom_fields_values, treatment_plan, follow_up_instructions,
                medical_leave_days, medical_leave_start, medical_leave_end,
                signed, signed_at, digital_signature_hash,
                created_at, updated_at
    `;
    const result = await this.pool.query(query, [id, digital_signature_hash]);
    if (result.rows.length === 0) return null;
    return this.mapRowToConsultation(result.rows[0]);
  }

  async addDiagnosis(input: CreateConsultationDiagnosisInput): Promise<ConsultationDiagnosis> {
    const query = `
      INSERT INTO consultation_diagnoses (
        consultation_id, icd10_code, is_primary, notes
      )
      VALUES ($1, $2, $3, $4)
      RETURNING id, consultation_id, icd10_code, is_primary, notes, created_at
    `;
    const values = [
      input.consultation_id,
      input.icd10_code,
      input.is_primary ?? false,
      input.notes ?? null,
    ];
    const result = await this.pool.query(query, values);
    return this.mapRowToDiagnosis(result.rows[0]);
  }

  async getDiagnosesByConsultation(
    consultation_id: string
  ): Promise<ConsultationDiagnosis[]> {
    const query = `
      SELECT id, consultation_id, icd10_code, is_primary, notes, created_at
      FROM consultation_diagnoses
      WHERE consultation_id = $1
      ORDER BY is_primary DESC, created_at ASC
    `;
    const result = await this.pool.query(query, [consultation_id]);
    return result.rows.map((row) => this.mapRowToDiagnosis(row));
  }

  private mapRowToConsultation(row: any): Consultation {
    return {
      id: row.id,
      appointment_id: row.appointment_id,
      patient_id: row.patient_id,
      doctor_id: row.doctor_id,
      clinic_consultation_template_id: row.clinic_consultation_template_id,
      consultation_date: new Date(row.consultation_date),
      chief_complaint: row.chief_complaint,
      history_present_illness: row.history_present_illness,
      past_medical_history: row.past_medical_history,
      family_history: row.family_history,
      social_history: row.social_history,
      physical_exam: row.physical_exam,
      vital_signs:
        typeof row.vital_signs === 'string'
          ? JSON.parse(row.vital_signs)
          : row.vital_signs ?? {},
      custom_fields_values:
        typeof row.custom_fields_values === 'string'
          ? JSON.parse(row.custom_fields_values)
          : row.custom_fields_values ?? {},
      treatment_plan: row.treatment_plan,
      follow_up_instructions: row.follow_up_instructions,
      medical_leave_days: parseInt(row.medical_leave_days, 10) || 0,
      medical_leave_start: row.medical_leave_start
        ? new Date(row.medical_leave_start)
        : undefined,
      medical_leave_end: row.medical_leave_end
        ? new Date(row.medical_leave_end)
        : undefined,
      signed: row.signed,
      signed_at: row.signed_at ? new Date(row.signed_at) : undefined,
      digital_signature_hash: row.digital_signature_hash,
      created_at: new Date(row.created_at),
      updated_at: new Date(row.updated_at),
    };
  }

  private mapRowToDiagnosis(row: any): ConsultationDiagnosis {
    return {
      id: row.id,
      consultation_id: row.consultation_id,
      icd10_code: row.icd10_code,
      is_primary: row.is_primary,
      notes: row.notes,
      created_at: new Date(row.created_at),
    };
  }
}