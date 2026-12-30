/**
 * Repositorio de tasas de cambio vigentes (currency_rates)
 * Medical-System — Consultorio Médico Especializado (Venezuela)
 *
 * Principio SRP: solo acceso a datos de currency_rates.
 */

import { Pool } from 'pg';
import { ActiveCurrencyRate } from '../invoices/invoice-currency-conversion';
import { NormalizedCurrencyRateInput } from './currency-rates.validation';

export interface CurrencyRateRecord extends ActiveCurrencyRate {
  id: string;
  source: string;
  created_at: Date;
}

export class CurrencyRateRepository {
  constructor(private readonly pool: Pool) {}

  async findActive(): Promise<CurrencyRateRecord[]> {
    const result = await this.pool.query(`
      SELECT id, from_currency, to_currency, rate, effective_date, source, created_at
      FROM currency_rates
      WHERE effective_date <= CURRENT_DATE
      ORDER BY effective_date DESC, from_currency, to_currency
    `);
    return result.rows.map((row) => ({
      id: row.id,
      from_currency: String(row.from_currency).trim(),
      to_currency: String(row.to_currency).trim(),
      rate: parseFloat(row.rate),
      effective_date: row.effective_date instanceof Date
        ? row.effective_date.toISOString().slice(0, 10)
        : String(row.effective_date).slice(0, 10),
      source: row.source ?? 'manual',
      created_at: new Date(row.created_at),
    }));
  }

  async list(): Promise<CurrencyRateRecord[]> {
    const result = await this.pool.query(`
      SELECT id, from_currency, to_currency, rate, effective_date, source, created_at
      FROM currency_rates
      ORDER BY effective_date DESC, from_currency, to_currency
    `);
    return result.rows.map((row) => ({
      id: row.id,
      from_currency: String(row.from_currency).trim(),
      to_currency: String(row.to_currency).trim(),
      rate: parseFloat(row.rate),
      effective_date: row.effective_date instanceof Date
        ? row.effective_date.toISOString().slice(0, 10)
        : String(row.effective_date).slice(0, 10),
      source: row.source ?? 'manual',
      created_at: new Date(row.created_at),
    }));
  }

  async upsert(input: NormalizedCurrencyRateInput): Promise<CurrencyRateRecord> {
    const result = await this.pool.query(
      `INSERT INTO currency_rates (from_currency, to_currency, rate, effective_date, source)
       VALUES ($1, $2, $3, $4, $5)
       ON CONFLICT (from_currency, to_currency, effective_date)
       DO UPDATE SET rate = EXCLUDED.rate, source = EXCLUDED.source
       RETURNING id, from_currency, to_currency, rate, effective_date, source, created_at`,
      [
        input.from_currency,
        input.to_currency,
        input.rate,
        input.effective_date,
        input.source,
      ]
    );
    const row = result.rows[0];
    return {
      id: row.id,
      from_currency: String(row.from_currency).trim(),
      to_currency: String(row.to_currency).trim(),
      rate: parseFloat(row.rate),
      effective_date: row.effective_date instanceof Date
        ? row.effective_date.toISOString().slice(0, 10)
        : String(row.effective_date).slice(0, 10),
      source: row.source ?? 'manual',
      created_at: new Date(row.created_at),
    };
  }

  async delete(id: string): Promise<boolean> {
    const result = await this.pool.query(`DELETE FROM currency_rates WHERE id = $1`, [id]);
    return (result.rowCount ?? 0) > 0;
  }
}
