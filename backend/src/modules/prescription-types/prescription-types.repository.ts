/**
 * Repositorio de tipos de receta
 * Medical-System — Consultorio Médico Especializado (Venezuela)
 */

import { Pool } from 'pg';
import { IPrescriptionTypeRepository } from './prescription-types.repository.interface';
import { PrescriptionType, PrescriptionTypeFilters } from './prescription-types.types';

const COLUMNS = 'id, name, code, requires_special_form, max_renewals, is_active, created_at';

export class PrescriptionTypeRepository implements IPrescriptionTypeRepository {
  constructor(private readonly pool: Pool) {}

  async list(filters: PrescriptionTypeFilters = {}): Promise<PrescriptionType[]> {
    const where = filters.includeInactive ? '' : 'WHERE is_active = TRUE';
    const result = await this.pool.query(
      `SELECT ${COLUMNS} FROM prescription_types ${where} ORDER BY CASE code
        WHEN 'COMMON' THEN 1 WHEN 'PSYCHOTROPIC' THEN 2 WHEN 'NARCOTIC' THEN 3 ELSE 99 END, name ASC`
    );
    return result.rows.map((row) => this.mapRow(row));
  }

  async findById(id: string): Promise<PrescriptionType | null> {
    const result = await this.pool.query(`SELECT ${COLUMNS} FROM prescription_types WHERE id = $1 LIMIT 1`, [id]);
    return result.rows[0] ? this.mapRow(result.rows[0]) : null;
  }

  async findByCode(code: string): Promise<PrescriptionType | null> {
    const result = await this.pool.query(
      `SELECT ${COLUMNS} FROM prescription_types WHERE UPPER(code) = $1 LIMIT 1`,
      [code.toUpperCase()]
    );
    return result.rows[0] ? this.mapRow(result.rows[0]) : null;
  }

  private mapRow(row: any): PrescriptionType {
    return {
      id: row.id,
      name: row.name,
      code: row.code,
      requires_special_form: row.requires_special_form,
      max_renewals: row.max_renewals,
      is_active: row.is_active,
      created_at: row.created_at,
    };
  }
}
