/**
 * Repositorio de tasas de IVA/ISLR
 * Medical-System — Consultorio Médico Especializado (Venezuela)
 */

import { Pool } from 'pg';
import { ITaxRateRepository } from './tax-rates.repository.interface';
import {
  TaxRate,
  TaxRateFilters,
  TaxRateListResult,
  CreateTaxRateInput,
  UpdateTaxRateInput,
} from './tax-rates.types';

const COLUMNS = `id, tax_type, percentage, effective_from, effective_to, created_at, updated_at`;

function mapRow(row: any): TaxRate {
  return {
    id: row.id,
    tax_type: row.tax_type,
    percentage: Number(row.percentage),
    effective_from:
      row.effective_from instanceof Date
        ? row.effective_from.toISOString().slice(0, 10)
        : String(row.effective_from).slice(0, 10),
    effective_to: row.effective_to
      ? row.effective_to instanceof Date
        ? row.effective_to.toISOString().slice(0, 10)
        : String(row.effective_to).slice(0, 10)
      : null,
    created_at: row.created_at,
    updated_at: row.updated_at,
  };
}

export class TaxRateRepository implements ITaxRateRepository {
  constructor(private readonly pool: Pool) {}

  async list(filters: TaxRateFilters = {}): Promise<TaxRateListResult> {
    const conditions: string[] = [];
    const values: any[] = [];

    if (filters.tax_type) {
      values.push(filters.tax_type);
      conditions.push(`tax_type = $${values.length}`);
    }
    if (filters.active_only) {
      const today = new Date().toISOString().slice(0, 10);
      values.push(today);
      conditions.push(`effective_from <= $${values.length} AND (effective_to IS NULL OR effective_to >= $${values.length})`);
    }

    const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
    const limit = Math.min(Math.max(Number(filters.limit) || 100, 1), 200);
    const offset = Math.max(Number(filters.offset) || 0, 0);

    const countResult = await this.pool.query(
      `SELECT COUNT(*)::int AS total FROM tax_rates ${where}`,
      values
    );
    const result = await this.pool.query(
      `SELECT ${COLUMNS} FROM tax_rates ${where}
        ORDER BY effective_from DESC, created_at DESC
        LIMIT $${values.length + 1} OFFSET $${values.length + 2}`,
      [...values, limit, offset]
    );

    return {
      tax_rates: result.rows.map(mapRow),
      total: countResult.rows[0]?.total ?? 0,
    };
  }

  async findById(id: string): Promise<TaxRate | null> {
    const result = await this.pool.query(
      `SELECT ${COLUMNS} FROM tax_rates WHERE id = $1`,
      [id]
    );
    return result.rows.length ? mapRow(result.rows[0]) : null;
  }

  async findActive(taxType: 'IVA' | 'ISLR', onDate?: string): Promise<TaxRate | null> {
    const date = onDate ?? new Date().toISOString().slice(0, 10);
    const result = await this.pool.query(
      `SELECT ${COLUMNS} FROM tax_rates
        WHERE tax_type = $1 AND effective_from <= $2
          AND (effective_to IS NULL OR effective_to >= $2)
        ORDER BY effective_from DESC, created_at DESC
        LIMIT 1`,
      [taxType, date]
    );
    return result.rows.length ? mapRow(result.rows[0]) : null;
  }

  async create(input: CreateTaxRateInput): Promise<TaxRate> {
    const result = await this.pool.query(
      `INSERT INTO tax_rates (tax_type, percentage, effective_from, effective_to)
       VALUES ($1, $2, $3, $4)
       RETURNING ${COLUMNS}`,
      [input.tax_type, input.percentage, input.effective_from, input.effective_to ?? null]
    );
    return mapRow(result.rows[0]);
  }

  async update(id: string, input: UpdateTaxRateInput): Promise<TaxRate | null> {
    const fields: string[] = [];
    const values: any[] = [];
    const assign = (column: string, value: any) => {
      values.push(value);
      fields.push(`${column} = $${values.length}`);
    };

    if (input.tax_type !== undefined) assign('tax_type', input.tax_type);
    if (input.percentage !== undefined) assign('percentage', input.percentage);
    if (input.effective_from !== undefined) assign('effective_from', input.effective_from);
    if (input.effective_to !== undefined) assign('effective_to', input.effective_to);
    if (!fields.length) return this.findById(id);

    values.push(id);
    const result = await this.pool.query(
      `UPDATE tax_rates SET ${fields.join(', ')}, updated_at = NOW()
        WHERE id = $${values.length}
        RETURNING ${COLUMNS}`,
      values
    );
    return result.rows.length ? mapRow(result.rows[0]) : null;
  }

  async delete(id: string): Promise<boolean> {
    const result = await this.pool.query(`DELETE FROM tax_rates WHERE id = $1`, [id]);
    return (result.rowCount ?? 0) > 0;
  }
}
