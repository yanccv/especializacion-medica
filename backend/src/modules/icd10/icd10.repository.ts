/**
 * Repositorio ICD-10 — acceso a datos
 * Medical-System — Consultorio Médico Especializado (Venezuela)
 */

import { Pool } from 'pg';
import { IIcd10Repository } from './icd10.repository.interface';
import { Icd10Code, Icd10Filters, Icd10ListResult } from './icd10.types';

const COLUMNS = 'code, description, chapter, is_active';

export class Icd10Repository implements IIcd10Repository {
  constructor(private readonly pool: Pool) {}

  async list(filters: Icd10Filters = {}): Promise<Icd10ListResult> {
    const conditions: string[] = ['is_active = TRUE'];
    const values: any[] = [];

    if (filters.search) {
      values.push(`%${filters.search.toLowerCase()}%`);
      conditions.push(
        `(LOWER(code) LIKE $${values.length} OR LOWER(description) LIKE $${values.length})`
      );
    }

    const where = `WHERE ${conditions.join(' AND ')}`;
    const countResult = await this.pool.query(
      `SELECT COUNT(*)::int AS total FROM icd10_codes ${where}`,
      values
    );

    const limit = filters.limit ?? 50;
    const offset = filters.offset ?? 0;
    const pagingValues = [...values, limit, offset];
    const result = await this.pool.query(
      `SELECT ${COLUMNS} FROM icd10_codes ${where}
       ORDER BY code ASC
       LIMIT $${pagingValues.length - 1} OFFSET $${pagingValues.length}`,
      pagingValues
    );

    return {
      codes: result.rows.map((row) => this.mapRow(row)),
      total: countResult.rows[0]?.total ?? 0,
    };
  }

  async findByCode(code: string): Promise<Icd10Code | null> {
    const result = await this.pool.query(
      `SELECT ${COLUMNS} FROM icd10_codes WHERE UPPER(code) = UPPER($1) LIMIT 1`,
      [code]
    );
    return result.rows[0] ? this.mapRow(result.rows[0]) : null;
  }

  async findByCodes(codes: string[]): Promise<Icd10Code[]> {
    if (codes.length === 0) return [];
    const upper = codes.map((c) => c.toUpperCase());
    const result = await this.pool.query(
      `SELECT ${COLUMNS} FROM icd10_codes WHERE UPPER(code) = ANY($1::text[])`,
      [upper]
    );
    const byCode = new Map<string, Icd10Code>();
    for (const row of result.rows) {
      const mapped = this.mapRow(row);
      byCode.set(mapped.code.toUpperCase(), mapped);
    }
    // preserve requested order
    return upper.map((c) => byCode.get(c)).filter((c): c is Icd10Code => !!c);
  }

  private mapRow(row: any): Icd10Code {
    return {
      code: row.code,
      description: row.description,
      chapter: row.chapter ?? null,
      is_active: row.is_active,
    };
  }
}
