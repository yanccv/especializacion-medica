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
  CreateSpecialtyInput,
  UpdateSpecialtyInput,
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

  async create(input: CreateSpecialtyInput): Promise<Specialty> {
    const config = normalizeSpecialtyConfig(input.config ?? {});
    const result = await this.pool.query(
      `INSERT INTO specialties (
         code, name, description, handles_controlled_substances,
         default_duration_min, is_active, config
       ) VALUES ($1,$2,$3,$4,$5,$6,$7)
       RETURNING ${COLUMNS}`,
      [
        input.code,
        input.name,
        input.description ?? null,
        input.handles_controlled_substances ?? false,
        input.default_duration_min ?? 30,
        input.is_active ?? true,
        JSON.stringify(config),
      ]
    );
    return this.mapRow(result.rows[0]);
  }

  async update(id: string, input: UpdateSpecialtyInput): Promise<Specialty | null> {
    const current = await this.findById(id);
    if (!current) return null;
    const mergedConfig = input.config
      ? normalizeSpecialtyConfig({ ...current.config, ...input.config })
      : current.config;

    const result = await this.pool.query(
      `UPDATE specialties SET
         code = $2,
         name = $3,
         description = $4,
         handles_controlled_substances = $5,
         default_duration_min = $6,
         is_active = $7,
         config = $8,
         updated_at = NOW()
       WHERE id = $1
       RETURNING ${COLUMNS}`,
      [
        id,
        input.code ?? current.code,
        input.name ?? current.name,
        input.description === undefined ? current.description : input.description,
        input.handles_controlled_substances ?? current.handles_controlled_substances,
        input.default_duration_min ?? current.default_duration_min,
        input.is_active ?? current.is_active,
        JSON.stringify(mergedConfig),
      ]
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
