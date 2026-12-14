/**
 * Implementación del repositorio del catálogo de especialidades
 * Medical-System — Consultorio Médico Especializado (Venezuela)
 *
 * Principio SRP: solo acceso a datos de `specialties`.
 * Principio DIP: implementa ISpecialtyRepository.
 */

import { Pool } from 'pg';
import { ISpecialtyRepository } from './specialties.repository.interface';
import {
  Specialty,
  SpecialtyFilters,
  SpecialtyListResult,
} from './specialties.types';
import { normalizeSpecialtyConfig } from './specialties.config';

const COLUMNS = `
  id, code, name, description, handles_controlled_substances,
  default_duration_min, is_active, config, created_at, updated_at
`;

export class SpecialtyRepository implements ISpecialtyRepository {
  constructor(private readonly pool: Pool) {}

  async list(filters: SpecialtyFilters = {}): Promise<SpecialtyListResult> {
    const conditions: string[] = [];
    const values: any[] = [];

    if (!filters.includeInactive) {
      conditions.push('is_active = TRUE');
    }
    if (filters.search) {
      values.push(`%${filters.search.toLowerCase()}%`);
      conditions.push(
        `(LOWER(name) LIKE $${values.length} OR LOWER(code) LIKE $${values.length})`
      );
    }

    const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
    const countResult = await this.pool.query(
      `SELECT COUNT(*)::int AS total FROM specialties ${where}`,
      values
    );

    const limit = filters.limit ?? 100;
    const offset = filters.offset ?? 0;
    const pagingValues = [...values, limit, offset];
    const result = await this.pool.query(
      `SELECT ${COLUMNS} FROM specialties ${where}
       ORDER BY code ASC
       LIMIT $${pagingValues.length - 1} OFFSET $${pagingValues.length}`,
      pagingValues
    );

    return {
      specialties: result.rows.map((row) => this.mapRow(row)),
      total: countResult.rows[0]?.total ?? 0,
    };
  }

  async findById(id: string): Promise<Specialty | null> {
    const result = await this.pool.query(
      `SELECT ${COLUMNS} FROM specialties WHERE id = $1 LIMIT 1`,
      [id]
    );
    return result.rows[0] ? this.mapRow(result.rows[0]) : null;
  }

  async findByCode(code: string): Promise<Specialty | null> {
    const result = await this.pool.query(
      `SELECT ${COLUMNS} FROM specialties WHERE UPPER(code) = UPPER($1) LIMIT 1`,
      [code]
    );
    return result.rows[0] ? this.mapRow(result.rows[0]) : null;
  }

  private mapRow(row: any): Specialty {
    return {
      id: row.id,
      code: row.code,
      name: row.name,
      description: row.description ?? null,
      handles_controlled_substances: row.handles_controlled_substances,
      default_duration_min: row.default_duration_min,
      is_active: row.is_active,
      config: normalizeSpecialtyConfig(row.config),
      created_at: row.created_at,
      updated_at: row.updated_at,
    };
  }
}
