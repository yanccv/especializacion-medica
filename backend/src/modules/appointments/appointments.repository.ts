/**
 * Implementación del repositorio de citas
 * Medical-System — Consultorio Médico Especializado (Venezuela)
 * 
 * Principio SRP: Solo maneja acceso a datos de citas.
 * Principio DIP: Implementa IAppointmentRepository (abstracción).
 * Principio LSP: Puede ser sustituida por cualquier otra implementación.
 */

import { Pool } from 'pg';
import { IAppointmentRepository } from './appointments.repository.interface';
import {
  Appointment,
  CreateAppointmentInput,
  UpdateAppointmentInput,
  AppointmentFilters,
  AppointmentListResult,
} from './appointments.types';

export class AppointmentRepository implements IAppointmentRepository {
  constructor(private readonly pool: Pool) {}

  async findById(id: string): Promise<Appointment | null> {
    const query = `
      SELECT id, patient_id, doctor_id, specialty_id, appointment_date,
             duration_min, type, status, reason, notes, price, currency,
             reminder_48h_sent, reminder_24h_sent, confirmation_sent, reminder_day_sent,created_at, updated_at, cancelled_at, cancelled_reason
      FROM appointments
      WHERE id = $1
    `;
    const result = await this.pool.query(query, [id]);
    if (result.rows.length === 0) return null;
    return this.mapRowToAppointment(result.rows[0]);
  }

  async create(input: CreateAppointmentInput): Promise<Appointment> {
    const query = `
      INSERT INTO appointments (
        patient_id, doctor_id, specialty_id, appointment_date,
        duration_min, type, status, reason, notes, price, currency
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
      RETURNING id, patient_id, doctor_id, specialty_id, appointment_date,
                duration_min, type, status, reason, notes, price, currency,
                reminder_48h_sent, reminder_24h_sent, confirmation_sent, reminder_day_sent,created_at, updated_at, cancelled_at, cancelled_reason
    `;
    const appointmentDate =
      input.appointment_date instanceof Date
        ? input.appointment_date.toISOString()
        : input.appointment_date;

    const values = [
      input.patient_id,
      input.doctor_id,
      input.specialty_id ?? null,
      appointmentDate,
      input.duration_min ?? 30,
      input.type ?? 'first_visit',
      'scheduled',
      input.reason ?? null,
      input.notes ?? null,
      input.price,
      input.currency ?? 'VES',
    ];

    const result = await this.pool.query(query, values);
    return this.mapRowToAppointment(result.rows[0]);
  }

  async update(
    id: string,
    input: UpdateAppointmentInput
  ): Promise<Appointment | null> {
    const fields: string[] = [];
    const values: any[] = [];
    let paramIndex = 1;

    if (input.patient_id !== undefined) {
      fields.push(`patient_id = $${paramIndex++}`);
      values.push(input.patient_id);
    }
    if (input.doctor_id !== undefined) {
      fields.push(`doctor_id = $${paramIndex++}`);
      values.push(input.doctor_id);
    }
    if (input.specialty_id !== undefined) {
      fields.push(`specialty_id = $${paramIndex++}`);
      values.push(input.specialty_id);
    }
    if (input.appointment_date !== undefined) {
      fields.push(`appointment_date = $${paramIndex++}`);
      values.push(
        input.appointment_date instanceof Date
          ? input.appointment_date.toISOString()
          : input.appointment_date
      );
    }
    if (input.duration_min !== undefined) {
      fields.push(`duration_min = $${paramIndex++}`);
      values.push(input.duration_min);
    }
    if (input.type !== undefined) {
      fields.push(`type = $${paramIndex++}`);
      values.push(input.type);
    }
    if (input.status !== undefined) {
      fields.push(`status = $${paramIndex++}`);
      values.push(input.status);
    }
    if (input.reason !== undefined) {
      fields.push(`reason = $${paramIndex++}`);
      values.push(input.reason);
    }
    if (input.notes !== undefined) {
      fields.push(`notes = $${paramIndex++}`);
      values.push(input.notes);
    }
    if (input.price !== undefined) {
      fields.push(`price = $${paramIndex++}`);
      values.push(input.price);
    }
    if (input.currency !== undefined) {
      fields.push(`currency = $${paramIndex++}`);
      values.push(input.currency);
    }
    if (input.cancelled_reason !== undefined) {
      fields.push(`cancelled_reason = $${paramIndex++}`);
      values.push(input.cancelled_reason);
    }

    if (fields.length === 0) {
      return this.findById(id);
    }

    fields.push(`updated_at = NOW()`);
    values.push(id);

    const query = `
      UPDATE appointments
      SET ${fields.join(', ')}
      WHERE id = $${paramIndex}
      RETURNING id, patient_id, doctor_id, specialty_id, appointment_date,
                duration_min, type, status, reason, notes, price, currency,
                reminder_48h_sent, reminder_24h_sent, confirmation_sent, reminder_day_sent,created_at, updated_at, cancelled_at, cancelled_reason
    `;

    const result = await this.pool.query(query, values);
    if (result.rows.length === 0) return null;
    return this.mapRowToAppointment(result.rows[0]);
  }

  async deactivate(id: string): Promise<boolean> {
    const query = `
      UPDATE appointments
      SET status = 'cancelled_doctor', cancelled_at = NOW(), updated_at = NOW()
      WHERE id = $1
      RETURNING id
    `;
    const result = await this.pool.query(query, [id]);
    return result.rows.length > 0;
  }

  async list(filters: AppointmentFilters): Promise<AppointmentListResult> {
    const conditions: string[] = [];
    const values: any[] = [];
    let paramIndex = 1;

    if (filters.doctor_id) {
      conditions.push(`doctor_id = $${paramIndex++}`);
      values.push(filters.doctor_id);
    }
    if (filters.patient_id) {
      conditions.push(`patient_id = $${paramIndex++}`);
      values.push(filters.patient_id);
    }
    if (filters.specialty_id) {
      conditions.push(`specialty_id = $${paramIndex++}`);
      values.push(filters.specialty_id);
    }
    if (filters.status) {
      conditions.push(`status = $${paramIndex++}`);
      values.push(filters.status);
    }
    if (filters.type) {
      conditions.push(`type = $${paramIndex++}`);
      values.push(filters.type);
    }
    if (filters.date_from) {
      conditions.push(`appointment_date >= $${paramIndex++}`);
      values.push(
        filters.date_from instanceof Date
          ? filters.date_from.toISOString()
          : filters.date_from
      );
    }
    if (filters.date_to) {
      conditions.push(`appointment_date <= $${paramIndex++}`);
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
      FROM appointments
      ${whereClause}
    `;
    const countResult = await this.pool.query(countQuery, values);
    const total = countResult.rows[0].total;

    const listQuery = `
      SELECT id, patient_id, doctor_id, specialty_id, appointment_date,
             duration_min, type, status, reason, notes, price, currency,
             reminder_48h_sent, reminder_24h_sent, confirmation_sent, reminder_day_sent,created_at, updated_at, cancelled_at, cancelled_reason
      FROM appointments
      ${whereClause}
      ORDER BY appointment_date ASC
      LIMIT $${paramIndex++} OFFSET $${paramIndex++}
    `;
    const listValues = [...values, limit, offset];
    const listResult = await this.pool.query(listQuery, listValues);

    return {
      appointments: listResult.rows.map((row) => this.mapRowToAppointment(row)),
      total,
      limit,
      offset,
    };
  }

  async existsOverlap(
    doctor_id: string,
    appointment_date: string | Date,
    duration_min: number,
    excludeId?: string
  ): Promise<boolean> {
    const dateStr =
      appointment_date instanceof Date
        ? appointment_date.toISOString()
        : appointment_date;

    const endDate = new Date(dateStr);
    endDate.setMinutes(endDate.getMinutes() + duration_min);

    let query: string;
    let values: any[];

    if (excludeId) {
      query = `
        SELECT id FROM appointments
        WHERE doctor_id = $1
          AND appointment_date < $3
          AND appointment_date + (duration_min || '1 minute')::interval > $2
          AND id <> $4
      `;
      values = [doctor_id, dateStr, endDate.toISOString(), excludeId];
    } else {
      query = `
        SELECT id FROM appointments
        WHERE doctor_id = $1
          AND appointment_date < $3
          AND appointment_date + (duration_min || '1 minute')::interval > $2
      `;
      values = [doctor_id, dateStr, endDate.toISOString()];
    }

    const result = await this.pool.query(query, values);
    return result.rows.length > 0;
  }

  async countByDoctorAndDate(
    doctor_id: string,
    date: string | Date
  ): Promise<number> {
    const dateStr = date instanceof Date ? date.toISOString() : date;
    const startOfDay = new Date(dateStr);
    startOfDay.setHours(0, 0, 0, 0);
    const endOfDay = new Date(startOfDay);
    endOfDay.setHours(23, 59, 59, 999);

    const query = `
      SELECT COUNT(*)::int AS total
      FROM appointments
      WHERE doctor_id = $1
        AND appointment_date >= $2
        AND appointment_date <= $3
    `;
    const result = await this.pool.query(query, [
      doctor_id,
      startOfDay.toISOString(),
      endOfDay.toISOString(),
    ]);
    return result.rows[0].total;
  }

  private mapRowToAppointment(row: any): Appointment {
    return {
      id: row.id,
      patient_id: row.patient_id,
      doctor_id: row.doctor_id,
      specialty_id: row.specialty_id,
      appointment_date: new Date(row.appointment_date),
      duration_min: parseInt(row.duration_min, 10),
      type: row.type,
      status: row.status,
      reason: row.reason,
      notes: row.notes,
      price: parseFloat(row.price),
      currency: row.currency,
      reminder_48h_sent: row.reminder_48h_sent,
      reminder_24h_sent: row.reminder_24h_sent,
      confirmation_sent: row.confirmation_sent,
      reminder_day_sent: row.reminder_day_sent ?? false,
      created_at: new Date(row.created_at),
      updated_at: new Date(row.updated_at),
      cancelled_at: row.cancelled_at ? new Date(row.cancelled_at) : undefined,
      cancelled_reason: row.cancelled_reason,
    };
  }
}