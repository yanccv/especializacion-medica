/**
 * Repositorio de servicios médicos
 * Medical-System — Consultorio Médico Especializado (Venezuela)
 */

import { Pool } from 'pg';
import { IMedicalServiceRepository } from './medical-services.repository.interface';
import {
  MedicalService,
  MedicalServiceFilters,
  CreateMedicalServiceInput,
  UpdateMedicalServiceInput,
} from './medical-services.types';

const COLUMNS = `
  ms.id, ms.doctor_id, u.full_name AS doctor_name, ms.name, ms.description,
  ms.unit_price, ms.currency, ms.includes_iva, ms.is_active,
  ms.created_at, ms.updated_at
`;

function mapRow(row: any): MedicalService {
  return {
    id: row.id,
    doctor_id: row.doctor_id,
    doctor_name: row.doctor_name ?? undefined,
    name: row.name,
    description: row.description ?? null,
    unit_price: Number(row.unit_price),
    currency: String(row.currency).trim() as MedicalService['currency'],
    includes_iva: Boolean(row.includes_iva),
    is_active: Boolean(row.is_active),
    created_at: row.created_at,
    updated_at: row.updated_at,
  };
}

export class MedicalServiceRepository implements IMedicalServiceRepository {
  constructor(private readonly pool: Pool) {}

  async list(filters: MedicalServiceFilters = {}): Promise<{ services: MedicalService[]; total: number }> {
    const conditions: string[] = [];
    const values: any[] = [];

    if (filters.doctor_id) {
      values.push(filters.doctor_id);
      conditions.push(`ms.doctor_id = $${values.length}`);
    }
    if (!filters.includeInactive) {
      conditions.push('ms.is_active = TRUE');
    }
    if (filters.search) {
      values.push(`%${filters.search.toLowerCase()}%`);
      conditions.push(
        `(LOWER(ms.name) LIKE $${values.length} OR LOWER(COALESCE(ms.description,'')) LIKE $${values.length})`
      );
    }

    const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
    const limit = Math.min(Math.max(Number(filters.limit) || 100, 1), 200);
    const offset = Math.max(Number(filters.offset) || 0, 0);

    const countResult = await this.pool.query(
      `SELECT COUNT(*)::int AS total FROM medical_services ms ${where}`,
      values
    );
    const result = await this.pool.query(
      `SELECT ${COLUMNS}
         FROM medical_services ms
         LEFT JOIN users u ON u.id = ms.doctor_id
         ${where}
        ORDER BY ms.name ASC
        LIMIT $${values.length + 1} OFFSET $${values.length + 2}`,
      [...values, limit, offset]
    );

    return {
      services: result.rows.map(mapRow),
      total: countResult.rows[0]?.total ?? 0,
    };
  }

  async findById(id: string): Promise<MedicalService | null> {
    const result = await this.pool.query(
      `SELECT ${COLUMNS}
         FROM medical_services ms
         LEFT JOIN users u ON u.id = ms.doctor_id
        WHERE ms.id = $1`,
      [id]
    );
    return result.rows.length ? mapRow(result.rows[0]) : null;
  }

  async doctorExists(id: string): Promise<boolean> {
    const result = await this.pool.query(`SELECT 1 FROM users WHERE id = $1`, [id]);
    return result.rows.length > 0;
  }

  async isDoctorTitular(id: string): Promise<boolean> {
    const result = await this.pool.query(
      `SELECT 1
         FROM users u
         INNER JOIN roles r ON r.id = u.role_id
        WHERE u.id = $1 AND u.is_active = TRUE AND r.name = 'medico_titular'`,
      [id]
    );
    return result.rows.length > 0;
  }

  async create(input: CreateMedicalServiceInput): Promise<MedicalService> {
    const result = await this.pool.query(
      `INSERT INTO medical_services
         (doctor_id, name, description, unit_price, currency, includes_iva, is_active)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       RETURNING id`,
      [
        input.doctor_id,
        input.name,
        input.description ?? null,
        input.unit_price,
        input.currency ?? 'VES',
        input.includes_iva ?? false,
        input.is_active ?? true,
      ]
    );
    return (await this.findById(result.rows[0].id))!;
  }

  async update(id: string, input: UpdateMedicalServiceInput): Promise<MedicalService | null> {
    const fields: string[] = [];
    const values: any[] = [];
    const assign = (column: string, value: any) => {
      values.push(value);
      fields.push(`${column} = $${values.length}`);
    };

    if (input.doctor_id !== undefined) assign('doctor_id', input.doctor_id);
    if (input.name !== undefined) assign('name', input.name);
    if (input.description !== undefined) assign('description', input.description);
    if (input.unit_price !== undefined) assign('unit_price', input.unit_price);
    if (input.currency !== undefined) assign('currency', input.currency);
    if (input.includes_iva !== undefined) assign('includes_iva', input.includes_iva);
    if (input.is_active !== undefined) assign('is_active', input.is_active);
    if (!fields.length) return this.findById(id);

    values.push(id);
    const result = await this.pool.query(
      `UPDATE medical_services SET ${fields.join(', ')}, updated_at = NOW()
        WHERE id = $${values.length}
        RETURNING id`,
      values
    );
    return result.rows.length ? this.findById(result.rows[0].id) : null;
  }

  async delete(id: string): Promise<boolean> {
    const result = await this.pool.query(`DELETE FROM medical_services WHERE id = $1`, [id]);
    return (result.rowCount ?? 0) > 0;
  }
}
