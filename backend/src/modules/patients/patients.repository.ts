/**
 * Implementación del repositorio de pacientes
 * Medical-System — Consultorio Médico Especializado (Venezuela)
 * 
 * Principio SRP: Solo maneja acceso a datos de pacientes.
 * Principio DIP: Implementa IPatientRepository (abstracción).
 * Principio LSP: Puede ser sustituida por cualquier otra implementación.
 */

import { Pool } from 'pg';
import { IPatientRepository } from './patients.repository.interface';
import {
  Patient,
  CreatePatientInput,
  UpdatePatientInput,
  PatientFilters,
  PatientListResult,
} from './patients.types';

export class PatientRepository implements IPatientRepository {
  constructor(private readonly pool: Pool) {}

  async findById(id: string): Promise<Patient | null> {
    const query = `
      SELECT id, cedula_type, cedula_number, cedula, first_name, last_name, full_name,
             birth_date, gender, blood_type, phone, whatsapp, email, address,
             state, city, parish, ivss_number, emergency_contact_name,
             emergency_contact_phone, allergies, chronic_conditions,
             current_medications, consent_data_processing, consent_marketing,
             consent_whatsapp, created_by, created_at, updated_at, deleted_at
      FROM patients
      WHERE id = $1 AND deleted_at IS NULL
    `;
    const result = await this.pool.query(query, [id]);
    if (result.rows.length === 0) return null;
    return this.mapRowToPatient(result.rows[0]);
  }

  async findByCedula(
    cedula_type: string,
    cedula_number: string
  ): Promise<Patient | null> {
    const cedula = `${cedula_type}-${cedula_number}`;
    const query = `
      SELECT id, cedula_type, cedula_number, cedula, first_name, last_name, full_name,
             birth_date, gender, blood_type, phone, whatsapp, email, address,
             state, city, parish, ivss_number, emergency_contact_name,
             emergency_contact_phone, allergies, chronic_conditions,
             current_medications, consent_data_processing, consent_marketing,
             consent_whatsapp, created_by, created_at, updated_at, deleted_at
      FROM patients
      WHERE cedula = $1 AND deleted_at IS NULL
    `;
    const result = await this.pool.query(query, [cedula]);
    if (result.rows.length === 0) return null;
    return this.mapRowToPatient(result.rows[0]);
  }

  async create(input: CreatePatientInput): Promise<Patient> {
    const query = `
      INSERT INTO patients (
        cedula_type, cedula_number, cedula, first_name, last_name, full_name,
        birth_date, gender, blood_type, phone, whatsapp, email, address,
        state, city, parish, ivss_number, emergency_contact_name,
        emergency_contact_phone, allergies, chronic_conditions,
        current_medications, consent_data_processing, consent_marketing,
        consent_whatsapp, created_by
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16,
              $17, $18, $19, $20, $21, $22, $23, $24, $25, $26)
      RETURNING id, cedula_type, cedula_number, cedula, first_name, last_name, full_name,
                birth_date, gender, blood_type, phone, whatsapp, email, address,
                state, city, parish, ivss_number, emergency_contact_name,
                emergency_contact_phone, allergies, chronic_conditions,
                current_medications, consent_data_processing, consent_marketing,
                consent_whatsapp, created_by, created_at, updated_at, deleted_at
    `;
    const fullName = `${input.first_name} ${input.last_name}`;
    const birthDate =
      input.birth_date instanceof Date
        ? input.birth_date.toISOString()
        : input.birth_date;

    const values = [
      input.cedula_type,
      input.cedula_number,
      `${input.cedula_type}-${input.cedula_number}`,
      input.first_name,
      input.last_name,
      fullName,
      birthDate,
      input.gender ?? null,
      input.blood_type ?? null,
      input.phone ?? null,
      input.whatsapp ?? null,
      input.email ?? null,
      input.address ?? null,
      input.state ?? null,
      input.city ?? null,
      input.parish ?? null,
      input.ivss_number ?? null,
      input.emergency_contact_name ?? null,
      input.emergency_contact_phone ?? null,
      input.allergies ?? null,
      input.chronic_conditions ?? null,
      input.current_medications ?? null,
      input.consent_data_processing ?? false,
      input.consent_marketing ?? false,
      input.consent_whatsapp ?? false,
      input.created_by ?? null,
    ];

    const result = await this.pool.query(query, values);
    return this.mapRowToPatient(result.rows[0]);
  }

  async update(
    id: string,
    input: UpdatePatientInput
  ): Promise<Patient | null> {
    const fields: string[] = [];
    const values: any[] = [];
    let paramIndex = 1;

    if (input.first_name !== undefined || input.last_name !== undefined) {
      const firstName = input.first_name ?? '';
      const lastName = input.last_name ?? '';
      fields.push(`first_name = $${paramIndex++}`);
      values.push(firstName);
      fields.push(`last_name = $${paramIndex++}`);
      values.push(lastName);
      fields.push(`full_name = $${paramIndex++}`);
      values.push(`${firstName} ${lastName}`.trim());
    }
    if (input.birth_date !== undefined) {
      fields.push(`birth_date = $${paramIndex++}`);
      values.push(
        input.birth_date instanceof Date
          ? input.birth_date.toISOString()
          : input.birth_date
      );
    }
    if (input.gender !== undefined) {
      fields.push(`gender = $${paramIndex++}`);
      values.push(input.gender);
    }
    if (input.blood_type !== undefined) {
      fields.push(`blood_type = $${paramIndex++}`);
      values.push(input.blood_type);
    }
    if (input.phone !== undefined) {
      fields.push(`phone = $${paramIndex++}`);
      values.push(input.phone);
    }
    if (input.whatsapp !== undefined) {
      fields.push(`whatsapp = $${paramIndex++}`);
      values.push(input.whatsapp);
    }
    if (input.email !== undefined) {
      fields.push(`email = $${paramIndex++}`);
      values.push(input.email);
    }
    if (input.address !== undefined) {
      fields.push(`address = $${paramIndex++}`);
      values.push(input.address);
    }
    if (input.state !== undefined) {
      fields.push(`state = $${paramIndex++}`);
      values.push(input.state);
    }
    if (input.city !== undefined) {
      fields.push(`city = $${paramIndex++}`);
      values.push(input.city);
    }
    if (input.parish !== undefined) {
      fields.push(`parish = $${paramIndex++}`);
      values.push(input.parish);
    }
    if (input.ivss_number !== undefined) {
      fields.push(`ivss_number = $${paramIndex++}`);
      values.push(input.ivss_number);
    }
    if (input.emergency_contact_name !== undefined) {
      fields.push(`emergency_contact_name = $${paramIndex++}`);
      values.push(input.emergency_contact_name);
    }
    if (input.emergency_contact_phone !== undefined) {
      fields.push(`emergency_contact_phone = $${paramIndex++}`);
      values.push(input.emergency_contact_phone);
    }
    if (input.allergies !== undefined) {
      fields.push(`allergies = $${paramIndex++}`);
      values.push(input.allergies);
    }
    if (input.chronic_conditions !== undefined) {
      fields.push(`chronic_conditions = $${paramIndex++}`);
      values.push(input.chronic_conditions);
    }
    if (input.current_medications !== undefined) {
      fields.push(`current_medications = $${paramIndex++}`);
      values.push(input.current_medications);
    }
    if (input.consent_data_processing !== undefined) {
      fields.push(`consent_data_processing = $${paramIndex++}`);
      values.push(input.consent_data_processing);
    }
    if (input.consent_marketing !== undefined) {
      fields.push(`consent_marketing = $${paramIndex++}`);
      values.push(input.consent_marketing);
    }
    if (input.consent_whatsapp !== undefined) {
      fields.push(`consent_whatsapp = $${paramIndex++}`);
      values.push(input.consent_whatsapp);
    }

    if (fields.length === 0) {
      return this.findById(id);
    }

    fields.push(`updated_at = NOW()`);
    values.push(id);

    const query = `
      UPDATE patients
      SET ${fields.join(', ')}
      WHERE id = $${paramIndex} AND deleted_at IS NULL
      RETURNING id, cedula_type, cedula_number, cedula, first_name, last_name, full_name,
                birth_date, gender, blood_type, phone, whatsapp, email, address,
                state, city, parish, ivss_number, emergency_contact_name,
                emergency_contact_phone, allergies, chronic_conditions,
                current_medications, consent_data_processing, consent_marketing,
                consent_whatsapp, created_by, created_at, updated_at, deleted_at
    `;

    const result = await this.pool.query(query, values);
    if (result.rows.length === 0) return null;
    return this.mapRowToPatient(result.rows[0]);
  }

  async deactivate(id: string): Promise<boolean> {
    const query = `
      UPDATE patients
      SET deleted_at = NOW(), updated_at = NOW()
      WHERE id = $1 AND deleted_at IS NULL
      RETURNING id
    `;
    const result = await this.pool.query(query, [id]);
    return result.rows.length > 0;
  }

  async list(filters: PatientFilters): Promise<PatientListResult> {
    const conditions: string[] = ['deleted_at IS NULL'];
    const values: any[] = [];
    let paramIndex = 1;

    if (filters.cedula) {
      conditions.push(`cedula ILIKE $${paramIndex++}`);
      values.push(`%${filters.cedula}%`);
    }
    if (filters.name) {
      conditions.push(`full_name ILIKE $${paramIndex++}`);
      values.push(`%${filters.name}%`);
    }
    if (filters.email) {
      conditions.push(`email ILIKE $${paramIndex++}`);
      values.push(`%${filters.email}%`);
    }
    if (filters.phone) {
      conditions.push(`phone ILIKE $${paramIndex++}`);
      values.push(`%${filters.phone}%`);
    }
    if (filters.whatsapp) {
      conditions.push(`whatsapp ILIKE $${paramIndex++}`);
      values.push(`%${filters.whatsapp}%`);
    }
    if (filters.is_active !== undefined) {
      conditions.push(`deleted_at IS ${filters.is_active ? 'NULL' : 'NOT NULL'}`);
    }

    const limit = filters.limit ?? 50;
    const offset = filters.offset ?? 0;

    const countQuery = `
      SELECT COUNT(*)::int AS total
      FROM patients
      WHERE ${conditions.join(' AND ')}
    `;
    const countResult = await this.pool.query(countQuery, values);
    const total = countResult.rows[0].total;

    const listQuery = `
      SELECT id, cedula_type, cedula_number, cedula, first_name, last_name, full_name,
             birth_date, gender, blood_type, phone, whatsapp, email, address,
             state, city, parish, ivss_number, emergency_contact_name,
             emergency_contact_phone, allergies, chronic_conditions,
             current_medications, consent_data_processing, consent_marketing,
             consent_whatsapp, created_by, created_at, updated_at, deleted_at
      FROM patients
      WHERE ${conditions.join(' AND ')}
      ORDER BY created_at DESC
      LIMIT $${paramIndex++} OFFSET $${paramIndex++}
    `;
    const listValues = [...values, limit, offset];
    const listResult = await this.pool.query(listQuery, listValues);

    return {
      patients: listResult.rows.map((row) => this.mapRowToPatient(row)),
      total,
      limit,
      offset,
    };
  }

  async cedulaExists(
    cedula_type: string,
    cedula_number: string,
    excludeId?: string
  ): Promise<boolean> {
    const cedula = `${cedula_type}-${cedula_number}`;
    let query: string;
    let values: any[];

    if (excludeId) {
      query = `
        SELECT id FROM patients
        WHERE cedula = $1 AND id <> $2 AND deleted_at IS NULL
      `;
      values = [cedula, excludeId];
    } else {
      query = `
        SELECT id FROM patients
        WHERE cedula = $1 AND deleted_at IS NULL
      `;
      values = [cedula];
    }

    const result = await this.pool.query(query, values);
    return result.rows.length > 0;
  }

  private mapRowToPatient(row: any): Patient {
    return {
      id: row.id,
      cedula_type: row.cedula_type,
      cedula_number: row.cedula_number,
      cedula: row.cedula,
      first_name: row.first_name,
      last_name: row.last_name,
      full_name: row.full_name,
      birth_date: new Date(row.birth_date),
      gender: row.gender,
      blood_type: row.blood_type,
      phone: row.phone,
      whatsapp: row.whatsapp,
      email: row.email,
      address: row.address,
      state: row.state,
      city: row.city,
      parish: row.parish,
      ivss_number: row.ivss_number,
      emergency_contact_name: row.emergency_contact_name,
      emergency_contact_phone: row.emergency_contact_phone,
      allergies: row.allergies,
      chronic_conditions: row.chronic_conditions,
      current_medications: row.current_medications,
      consent_data_processing: row.consent_data_processing,
      consent_marketing: row.consent_marketing,
      consent_whatsapp: row.consent_whatsapp,
      created_by: row.created_by,
      created_at: new Date(row.created_at),
      updated_at: new Date(row.updated_at),
      deleted_at: row.deleted_at ? new Date(row.deleted_at) : undefined,
    };
  }
}