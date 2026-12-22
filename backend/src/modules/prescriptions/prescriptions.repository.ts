/**
 * Repositorio de recetas
 * Medical-System — Consultorio Médico Especializado (Venezuela)
 */

import { Pool } from 'pg';
import { IPrescriptionRepository } from './prescriptions.repository.interface';
import { formatControlledPrescriptionNumber } from './prescriptions.numbering';
import {
  CreatePrescriptionRecordInput,
  Prescription,
  PrescriptionDetail,
  PrescriptionFilters,
  PrescriptionItem,
  PrescriptionListResult,
} from './prescriptions.types';

const COLS = `
  id, consultation_id, patient_id, doctor_id, prescription_type_id, prescription_number,
  issue_date, valid_until, renewal_count, max_renewals, diagnosis_summary, instructions,
  signed, signed_at, digital_signature_hash, sent_email, sent_whatsapp, created_at, updated_at
`;

const ITEM_COLS = `
  id, prescription_id, medication_id, medication_name, dcn, dosage, route, frequency,
  duration_days, quantity, refills, instructions, created_at
`;

export class PrescriptionRepository implements IPrescriptionRepository {
  constructor(private readonly pool: Pool) {}

  async list(filters: PrescriptionFilters = {}): Promise<PrescriptionListResult> {
    const conditions: string[] = [];
    const values: any[] = [];
    if (filters.patient_id) { values.push(filters.patient_id); conditions.push(`patient_id = $${values.length}`); }
    if (filters.consultation_id) { values.push(filters.consultation_id); conditions.push(`consultation_id = $${values.length}`); }
    const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';

    const count = await this.pool.query(`SELECT COUNT(*)::int AS total FROM prescriptions ${where}`, values);
    const limit = filters.limit ?? 50;
    const offset = filters.offset ?? 0;
    const paging = [...values, limit, offset];
    const result = await this.pool.query(
      `SELECT ${COLS} FROM prescriptions ${where} ORDER BY issue_date DESC, created_at DESC LIMIT $${paging.length - 1} OFFSET $${paging.length}`,
      paging
    );
    return { prescriptions: result.rows.map((r) => this.mapRow(r)), total: count.rows[0]?.total ?? 0 };
  }

  async findById(id: string): Promise<PrescriptionDetail | null> {
    const result = await this.pool.query(`SELECT ${COLS} FROM prescriptions WHERE id = $1 LIMIT 1`, [id]);
    if (!result.rows[0]) return null;
    const items = await this.pool.query(
      `SELECT ${ITEM_COLS} FROM prescription_items WHERE prescription_id = $1 ORDER BY created_at ASC`,
      [id]
    );
    return { ...this.mapRow(result.rows[0]), items: items.rows.map((r) => this.mapItem(r)) };
  }

  async create(input: CreatePrescriptionRecordInput): Promise<PrescriptionDetail> {
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');

      // La serie se reserva durante la transacción: si falla el INSERT de la
      // receta, el ROLLBACK devuelve el consecutivo y no se genera un hueco.
      let prescriptionNumber: string | null = null;
      const series = input.prescription_number_series;
      if (series) {
        const counter = await client.query(
          `INSERT INTO prescription_number_series (series_code, year, last_number)
           VALUES ($1, EXTRACT(YEAR FROM CURRENT_DATE)::int, 1)
           ON CONFLICT (series_code, year) DO UPDATE
             SET last_number = prescription_number_series.last_number + 1,
                 updated_at = NOW()
           RETURNING year, last_number`,
          [series]
        );
        const { year, last_number } = counter.rows[0];
        prescriptionNumber = formatControlledPrescriptionNumber(series, year, last_number);
      }

      const rx = await client.query(
        `INSERT INTO prescriptions (
          consultation_id, patient_id, doctor_id, prescription_type_id,
          prescription_number, diagnosis_summary, instructions, valid_until, max_renewals
        ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)
        RETURNING ${COLS}`,
        [
          input.consultation_id || null,
          input.patient_id,
          input.doctor_id,
          input.prescription_type_id,
          prescriptionNumber,
          input.diagnosis_summary ?? null,
          input.instructions ?? null,
          input.valid_until ?? null,
          input.max_renewals ?? 0,
        ]
      );
      const prescription = this.mapRow(rx.rows[0]);
      const items: PrescriptionItem[] = [];
      for (const item of input.items) {
        const inserted = await client.query(
          `INSERT INTO prescription_items (
            prescription_id, medication_id, medication_name, dcn, dosage, route,
            frequency, duration_days, quantity, refills, instructions
          ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)
          RETURNING ${ITEM_COLS}`,
          [
            prescription.id,
            item.medication_id,
            item.medication_name,
            item.dcn ?? null,
            item.dosage,
            item.route,
            item.frequency,
            item.duration_days ?? null,
            item.quantity ?? null,
            item.refills ?? 0,
            item.instructions ?? null,
          ]
        );
        items.push(this.mapItem(inserted.rows[0]));
      }
      await client.query('COMMIT');
      return { ...prescription, items };
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }

  async renew(id: string): Promise<PrescriptionDetail | null> {
    // La condición en el UPDATE evita renovaciones concurrentes por encima
    // del límite, incluso si dos peticiones pasaron la validación del servicio.
    const updated = await this.pool.query(
      `UPDATE prescriptions
          SET renewal_count = renewal_count + 1, updated_at = NOW()
        WHERE id = $1 AND renewal_count < max_renewals
        RETURNING id`,
      [id]
    );
    if (!updated.rows[0]) return null;
    return this.findById(id);
  }

  async markSent(id: string, channels: { email?: boolean; whatsapp?: boolean }): Promise<void> {
    const sets: string[] = [];
    const values: any[] = [];
    if (channels.email) { values.push(true); sets.push(`sent_email = $${values.length}`); }
    if (channels.whatsapp) { values.push(true); sets.push(`sent_whatsapp = $${values.length}`); }
    if (sets.length === 0) return;
    values.push(id);
    await this.pool.query(
      `UPDATE prescriptions SET ${sets.join(', ')}, updated_at = NOW() WHERE id = $${values.length}`,
      values
    );
  }

  async listMedicationHistory(patientId: string, limit = 100, offset = 0): Promise<{ items: any[]; total: number }> {
    const count = await this.pool.query(
      `SELECT COUNT(*)::int AS total
         FROM prescription_items i
         INNER JOIN prescriptions p ON p.id = i.prescription_id
        WHERE p.patient_id = $1`,
      [patientId]
    );
    const result = await this.pool.query(
      `SELECT
          p.id AS prescription_id,
          p.prescription_number,
          p.issue_date,
          p.doctor_id,
          p.diagnosis_summary,
          i.medication_id,
          i.medication_name,
          i.dcn,
          i.dosage,
          i.route,
          i.frequency,
          i.duration_days,
          i.quantity,
          i.instructions
        FROM prescription_items i
        INNER JOIN prescriptions p ON p.id = i.prescription_id
       WHERE p.patient_id = $1
       ORDER BY p.issue_date DESC, p.created_at DESC, i.created_at ASC
       LIMIT $2 OFFSET $3`,
      [patientId, limit, offset]
    );
    return {
      items: result.rows.map((row) => ({
        prescription_id: row.prescription_id,
        prescription_number: row.prescription_number ?? null,
        issue_date: row.issue_date,
        doctor_id: row.doctor_id,
        diagnosis_summary: row.diagnosis_summary ?? null,
        medication_id: row.medication_id,
        medication_name: row.medication_name,
        dcn: row.dcn ?? null,
        dosage: row.dosage,
        route: row.route,
        frequency: row.frequency,
        duration_days: row.duration_days ?? null,
        quantity: row.quantity ?? null,
        instructions: row.instructions ?? null,
      })),
      total: count.rows[0]?.total ?? 0,
    };
  }

  private mapRow(row: any): Prescription {
    return {
      id: row.id,
      consultation_id: row.consultation_id ?? null,
      patient_id: row.patient_id,
      doctor_id: row.doctor_id,
      prescription_type_id: row.prescription_type_id ?? null,
      prescription_number: row.prescription_number ?? null,
      issue_date: row.issue_date,
      valid_until: row.valid_until ?? null,
      renewal_count: row.renewal_count ?? 0,
      max_renewals: row.max_renewals ?? 0,
      diagnosis_summary: row.diagnosis_summary ?? null,
      instructions: row.instructions ?? null,
      signed: row.signed,
      signed_at: row.signed_at ?? null,
      digital_signature_hash: row.digital_signature_hash ?? null,
      sent_email: row.sent_email,
      sent_whatsapp: row.sent_whatsapp,
      created_at: row.created_at,
      updated_at: row.updated_at,
    };
  }

  private mapItem(row: any): PrescriptionItem {
    return {
      id: row.id,
      prescription_id: row.prescription_id,
      medication_id: row.medication_id,
      medication_name: row.medication_name,
      dcn: row.dcn ?? null,
      dosage: row.dosage,
      route: row.route,
      frequency: row.frequency,
      duration_days: row.duration_days ?? null,
      quantity: row.quantity ?? null,
      refills: row.refills ?? 0,
      instructions: row.instructions ?? null,
      created_at: row.created_at,
    };
  }
}
