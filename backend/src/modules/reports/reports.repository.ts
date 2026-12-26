/**
 * Repositorio de reportes de recaudación (Task 4.8)
 * Medical-System — Consultorio Médico Especializado (Venezuela)
 *
 * Principio SRP: solo consultas de agregación a PostgreSQL.
 * Principio DIP: implementa IReportsRepository.
 */

import { Pool } from 'pg';
import { IReportsRepository } from './reports.repository.interface';
import type {
  CollectionRecord,
  InvoiceStatusCount,
  NormalizedCollectionFilters,
} from './reports.types';

export class ReportsRepository implements IReportsRepository {
  constructor(private readonly pool: Pool) {}

  async getCollectionRecords(filters: NormalizedCollectionFilters): Promise<CollectionRecord[]> {
    const conditions: string[] = [];
    const values: any[] = [];
    let index = 1;

    if (filters.date_from) {
      conditions.push(`p.paid_at >= $${index++}`);
      values.push(filters.date_from);
    }
    if (filters.date_to) {
      conditions.push(`p.paid_at <= $${index++}`);
      values.push(filters.date_to);
    }
    if (filters.currency) {
      conditions.push(`i.currency = $${index++}`);
      values.push(filters.currency);
    }
    if (filters.method) {
      conditions.push(`p.method = $${index++}`);
      values.push(filters.method);
    }

    const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const query = `
      SELECT p.paid_at, i.invoice_number, i.customer_name,
             i.currency AS invoice_currency, p.currency AS payment_currency,
             p.method, p.amount, p.exchange_rate,
             p.amount_in_invoice_currency, p.reference, i.status AS invoice_status
      FROM payments p
      JOIN invoices i ON i.id = p.invoice_id
      ${where}
      ORDER BY p.paid_at ASC, p.created_at ASC
      LIMIT 5000
    `;
    const result = await this.pool.query(query, values);
    return result.rows.map((row) => ({
      paid_at: new Date(row.paid_at).toISOString(),
      invoice_number: row.invoice_number,
      customer_name: row.customer_name,
      invoice_currency: row.invoice_currency,
      payment_currency: row.payment_currency,
      method: row.method,
      amount: parseFloat(row.amount),
      exchange_rate: parseFloat(row.exchange_rate),
      amount_in_invoice_currency: parseFloat(row.amount_in_invoice_currency),
      reference: row.reference ?? undefined,
      invoice_status: row.invoice_status,
    }));
  }

  async getInvoiceStatusSummary(filters: NormalizedCollectionFilters): Promise<InvoiceStatusCount[]> {
    const conditions: string[] = [];
    const values: any[] = [];
    let index = 1;

    if (filters.date_from) {
      conditions.push(`issue_date >= $${index++}`);
      values.push(filters.date_from);
    }
    if (filters.date_to) {
      conditions.push(`issue_date <= $${index++}`);
      values.push(filters.date_to);
    }
    if (filters.currency) {
      conditions.push(`currency = $${index++}`);
      values.push(filters.currency);
    }

    const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const result = await this.pool.query(
      `
        SELECT status, COUNT(*)::int AS count, COALESCE(SUM(total), 0) AS total
        FROM invoices
        ${where}
        GROUP BY status
        ORDER BY status
      `,
      values
    );
    return result.rows.map((row) => ({
      status: row.status,
      count: row.count,
      total: parseFloat(row.total),
    }));
  }

  async getOutstandingAmount(filters: NormalizedCollectionFilters): Promise<number> {
    const conditions: string[] = [`i.status NOT IN ('paid', 'annulled')`];
    const values: any[] = [];
    let index = 1;

    if (filters.date_from) {
      conditions.push(`i.issue_date >= $${index++}`);
      values.push(filters.date_from);
    }
    if (filters.date_to) {
      conditions.push(`i.issue_date <= $${index++}`);
      values.push(filters.date_to);
    }
    if (filters.currency) {
      conditions.push(`i.currency = $${index++}`);
      values.push(filters.currency);
    }

    const result = await this.pool.query(
      `
        SELECT COALESCE(SUM(
          GREATEST(
            i.total - COALESCE(
              (SELECT SUM(p.amount_in_invoice_currency) FROM payments p WHERE p.invoice_id = i.id),
              0
            ),
            0
          )
        ), 0) AS outstanding
        FROM invoices i
        WHERE ${conditions.join(' AND ')}
      `,
      values
    );
    return parseFloat(result.rows[0].outstanding);
  }

  async getSeniatLogsSummary(): Promise<Array<{ status: string; count: number }>> {
    const result = await this.pool.query(
      `SELECT response_status AS status, COUNT(*)::int AS count
       FROM seniat_authorization_logs
       GROUP BY response_status
       ORDER BY response_status`
    );
    return result.rows.map((row) => ({ status: row.status ?? 'unknown', count: row.count }));
  }
}
