import { Pool } from 'pg';
import { IInvoiceSeriesRepository } from './invoice-series.repository.interface';
import { CreateInvoiceSeriesInput, InvoiceSeries, InvoiceSeriesListResult, UpdateInvoiceSeriesInput } from './invoice-series.types';

const COLS = `id, clinic_config_id, series_code, establishment_code, point_of_sale, last_number, is_active, created_at`;

export class InvoiceSeriesRepository implements IInvoiceSeriesRepository {
  constructor(private readonly pool: Pool) {}

  async list(clinicConfigId?: string): Promise<InvoiceSeriesListResult> {
    const values: any[] = [];
    let where = '';
    if (clinicConfigId) { values.push(clinicConfigId); where = `WHERE clinic_config_id = $1`; }
    const count = await this.pool.query(`SELECT COUNT(*)::int AS total FROM invoice_series ${where}`, values);
    const result = await this.pool.query(`SELECT ${COLS} FROM invoice_series ${where} ORDER BY series_code ASC, created_at ASC`, values);
    return { series: result.rows.map(this.mapRow), total: count.rows[0]?.total ?? 0 };
  }

  async findById(id: string): Promise<InvoiceSeries | null> {
    const r = await this.pool.query(`SELECT ${COLS} FROM invoice_series WHERE id = $1`, [id]);
    return r.rows[0] ? this.mapRow(r.rows[0]) : null;
  }

  async findActive(clinicConfigId?: string): Promise<InvoiceSeries | null> {
    const values: any[] = [];
    let where = 'WHERE is_active = TRUE';
    if (clinicConfigId) { values.push(clinicConfigId); where += ` AND clinic_config_id = $${values.length}`; }
    const r = await this.pool.query(`SELECT ${COLS} FROM invoice_series ${where} ORDER BY created_at ASC LIMIT 1`, values);
    return r.rows[0] ? this.mapRow(r.rows[0]) : null;
  }

  async findByCode(seriesCode: string, clinicConfigId?: string | null): Promise<InvoiceSeries | null> {
    const r = await this.pool.query(
      `SELECT ${COLS} FROM invoice_series
        WHERE UPPER(series_code) = UPPER($1)
          AND ($2::uuid IS NULL OR clinic_config_id IS NULL OR clinic_config_id = $2::uuid)
        LIMIT 1`,
      [seriesCode, clinicConfigId ?? null]
    );
    return r.rows[0] ? this.mapRow(r.rows[0]) : null;
  }

  async create(input: CreateInvoiceSeriesInput): Promise<InvoiceSeries> {
    const r = await this.pool.query(
      `INSERT INTO invoice_series (clinic_config_id, series_code, establishment_code, point_of_sale, last_number, is_active)
       VALUES ($1,$2,$3,$4,$5,$6) RETURNING ${COLS}`,
      [input.clinic_config_id ?? null, input.series_code, input.establishment_code ?? null, input.point_of_sale ?? null, input.last_number ?? 0, input.is_active ?? true]
    );
    return this.mapRow(r.rows[0]);
  }

  async update(id: string, input: UpdateInvoiceSeriesInput): Promise<InvoiceSeries | null> {
    const fields: string[] = [];
    const values: any[] = [];
    let i = 1;
    if (input.establishment_code !== undefined) { fields.push(`establishment_code = $${i++}`); values.push(input.establishment_code); }
    if (input.point_of_sale !== undefined) { fields.push(`point_of_sale = $${i++}`); values.push(input.point_of_sale); }
    if (input.is_active !== undefined) { fields.push(`is_active = $${i++}`); values.push(input.is_active); }
    if (fields.length === 0) return this.findById(id);
    values.push(id);
    const r = await this.pool.query(`UPDATE invoice_series SET ${fields.join(', ')} WHERE id = $${i} RETURNING ${COLS}`, values);
    return r.rows[0] ? this.mapRow(r.rows[0]) : null;
  }

  async reserveNextNumber(client: any, id: string): Promise<{ series_code: string; number: number } | null> {
    const r = await client.query(
      `UPDATE invoice_series SET last_number = last_number + 1 WHERE id = $1 AND is_active = TRUE RETURNING series_code, last_number`,
      [id]
    );
    if (!r.rows[0]) return null;
    return { series_code: r.rows[0].series_code, number: r.rows[0].last_number };
  }

  private mapRow = (row: any): InvoiceSeries => ({
    id: row.id,
    clinic_config_id: row.clinic_config_id ?? null,
    series_code: row.series_code,
    establishment_code: row.establishment_code ?? null,
    point_of_sale: row.point_of_sale ?? null,
    last_number: Number(row.last_number) || 0,
    is_active: row.is_active,
    created_at: row.created_at,
  });
}
