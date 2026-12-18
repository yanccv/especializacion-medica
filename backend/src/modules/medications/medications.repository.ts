/**
 * Repositorio de medicamentos
 * Medical-System — Consultorio Médico Especializado (Venezuela)
 */

import { Pool } from 'pg';
import { IMedicationRepository } from './medications.repository.interface';
import {
  Medication,
  MedicationFilters,
  MedicationListResult,
  CreateMedicationInput,
  UpdateMedicationInput,
} from './medications.types';

const COLUMNS = `
  id, dcn, brand_name, concentration, pharmaceutical_form,
  mpps_registration_number, is_controlled, controlled_schedule, is_active, created_at
`;

export class MedicationRepository implements IMedicationRepository {
  constructor(private readonly pool: Pool) {}

  async list(filters: MedicationFilters = {}): Promise<MedicationListResult> {
    const conditions: string[] = [];
    const values: any[] = [];

    if (!filters.includeInactive) {
      conditions.push('is_active = TRUE');
    }
    if (filters.search) {
      values.push(`%${filters.search.toLowerCase()}%`);
      conditions.push(
        `(LOWER(dcn) LIKE $${values.length} OR LOWER(COALESCE(brand_name,'')) LIKE $${values.length} OR LOWER(COALESCE(mpps_registration_number,'')) LIKE $${values.length})`
      );
    }
    if (typeof filters.controlled === 'boolean') {
      values.push(filters.controlled);
      conditions.push(`is_controlled = $${values.length}`);
    }

    const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
    const countResult = await this.pool.query(
      `SELECT COUNT(*)::int AS total FROM medications ${where}`,
      values
    );

    const limit = filters.limit ?? 50;
    const offset = filters.offset ?? 0;
    const pagingValues = [...values, limit, offset];
    const result = await this.pool.query(
      `SELECT ${COLUMNS} FROM medications ${where}
       ORDER BY dcn ASC, brand_name ASC NULLS LAST
       LIMIT $${pagingValues.length - 1} OFFSET $${pagingValues.length}`,
      pagingValues
    );

    return {
      medications: result.rows.map((row) => this.mapRow(row)),
      total: countResult.rows[0]?.total ?? 0,
    };
  }

  async findById(id: string): Promise<Medication | null> {
    const result = await this.pool.query(
      `SELECT ${COLUMNS} FROM medications WHERE id = $1 LIMIT 1`,
      [id]
    );
    return result.rows[0] ? this.mapRow(result.rows[0]) : null;
  }

  async create(input: CreateMedicationInput): Promise<Medication> {
    const result = await this.pool.query(
      `INSERT INTO medications (
         dcn, brand_name, concentration, pharmaceutical_form,
         mpps_registration_number, is_controlled, controlled_schedule, is_active
       ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8)
       RETURNING ${COLUMNS}`,
      [
        input.dcn,
        input.brand_name ?? null,
        input.concentration ?? null,
        input.pharmaceutical_form ?? null,
        input.mpps_registration_number ?? null,
        input.is_controlled ?? false,
        input.controlled_schedule ?? null,
        input.is_active ?? true,
      ]
    );
    return this.mapRow(result.rows[0]);
  }

  async update(id: string, input: UpdateMedicationInput): Promise<Medication | null> {
    const current = await this.findById(id);
    if (!current) return null;
    const result = await this.pool.query(
      `UPDATE medications SET
         dcn = $2,
         brand_name = $3,
         concentration = $4,
         pharmaceutical_form = $5,
         mpps_registration_number = $6,
         is_controlled = $7,
         controlled_schedule = $8,
         is_active = $9
       WHERE id = $1
       RETURNING ${COLUMNS}`,
      [
        id,
        input.dcn ?? current.dcn,
        input.brand_name === undefined ? current.brand_name : input.brand_name,
        input.concentration === undefined ? current.concentration : input.concentration,
        input.pharmaceutical_form === undefined ? current.pharmaceutical_form : input.pharmaceutical_form,
        input.mpps_registration_number === undefined ? current.mpps_registration_number : input.mpps_registration_number,
        input.is_controlled ?? current.is_controlled,
        input.controlled_schedule === undefined ? current.controlled_schedule : input.controlled_schedule,
        input.is_active ?? current.is_active,
      ]
    );
    return result.rows[0] ? this.mapRow(result.rows[0]) : null;
  }

  async deactivate(id: string): Promise<Medication | null> {
    const result = await this.pool.query(
      `UPDATE medications SET is_active = FALSE
       WHERE id = $1 AND is_active = TRUE
       RETURNING ${COLUMNS}`,
      [id]
    );
    return result.rows[0] ? this.mapRow(result.rows[0]) : null;
  }

  private mapRow(row: any): Medication {
    return {
      id: row.id,
      dcn: row.dcn,
      brand_name: row.brand_name ?? null,
      concentration: row.concentration ?? null,
      pharmaceutical_form: row.pharmaceutical_form ?? null,
      mpps_registration_number: row.mpps_registration_number ?? null,
      is_controlled: row.is_controlled,
      controlled_schedule: row.controlled_schedule ?? null,
      is_active: row.is_active,
      created_at: row.created_at,
    };
  }
}
