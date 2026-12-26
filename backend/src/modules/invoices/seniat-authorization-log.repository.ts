/**
 * Repositorio de logs de autorización SENIAT (Task 4.4, consultas en Task 4.9)
 * Medical-System — Consultorio Médico Especializado (Venezuela)
 *
 * Principio SRP: persiste y consulta la trazabilidad de cada envío al SENIAT.
 */

import { Pool } from 'pg';
import type { SeniatSubmissionLogEntry } from './seniat-submission.service';
import type {
  NormalizedTraceabilityFilters,
  SeniatResponseStatus,
} from './seniat-traceability';

export interface SeniatAuthorizationLogRecord {
  id: string;
  invoice_id: string;
  invoice_number: string;
  request_xml?: string;
  response_xml?: string;
  status_code: number | null;
  response_status: SeniatResponseStatus;
  authorization_number: string | null;
  control_code: string | null;
  error_message: string | null;
  requested_at: string;
  authorized_at: string | null;
}

const BASE_SELECT = `
  SELECT l.id, l.invoice_id, i.invoice_number,
         l.status_code, l.response_status, l.authorization_number,
         l.control_code, l.error_message, l.requested_at, l.authorized_at
`;

function mapRow(row: any, includeXml = false): SeniatAuthorizationLogRecord {
  const record: SeniatAuthorizationLogRecord = {
    id: row.id,
    invoice_id: row.invoice_id,
    invoice_number: row.invoice_number,
    status_code: row.status_code ?? null,
    response_status: row.response_status,
    authorization_number: row.authorization_number ?? null,
    control_code: row.control_code ?? null,
    error_message: row.error_message ?? null,
    requested_at: new Date(row.requested_at).toISOString(),
    authorized_at: row.authorized_at ? new Date(row.authorized_at).toISOString() : null,
  };
  if (includeXml) {
    record.request_xml = row.request_xml ?? undefined;
    record.response_xml = row.response_xml ?? undefined;
  }
  return record;
}

function buildWhere(filters: NormalizedTraceabilityFilters): { where: string; values: any[] } {
  const conditions: string[] = [];
  const values: any[] = [];
  let index = 1;

  if (filters.status) {
    conditions.push(`l.response_status = $${index++}`);
    values.push(filters.status);
  }
  if (filters.invoice_id) {
    conditions.push(`l.invoice_id = $${index++}`);
    values.push(filters.invoice_id);
  }
  if (filters.invoice_number) {
    conditions.push(`i.invoice_number ILIKE $${index++}`);
    values.push(`%${filters.invoice_number}%`);
  }
  if (filters.date_from) {
    conditions.push(`l.requested_at >= $${index++}`);
    values.push(filters.date_from);
  }
  if (filters.date_to) {
    conditions.push(`l.requested_at <= $${index++}`);
    values.push(filters.date_to);
  }

  return {
    where: conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '',
    values,
  };
}

export class SeniatAuthorizationLogRepository {
  constructor(private readonly pool: Pool) {}

  async create(entry: SeniatSubmissionLogEntry): Promise<void> {
    await this.pool.query(
      `INSERT INTO seniat_authorization_logs (
        invoice_id, request_xml, response_xml, status_code, response_status,
        authorization_number, control_code, error_message, authorized_at
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
      [
        entry.invoiceId,
        entry.requestXml ?? null,
        entry.responseXml ?? null,
        entry.statusCode ?? null,
        entry.responseStatus,
        entry.authorizationNumber ?? null,
        entry.controlCode ?? null,
        entry.errorMessage ?? null,
        entry.authorizedAt ? entry.authorizedAt.toISOString() : null,
      ]
    );
  }

  async findByInvoiceId(
    invoiceId: string,
    includeXml = false
  ): Promise<SeniatAuthorizationLogRecord[]> {
    const result = await this.pool.query(
      `${BASE_SELECT}${includeXml ? ', l.request_xml, l.response_xml' : ''}
       FROM seniat_authorization_logs l
       JOIN invoices i ON i.id = l.invoice_id
       WHERE l.invoice_id = $1
       ORDER BY l.requested_at DESC, l.id DESC
       LIMIT 100`,
      [invoiceId]
    );
    return result.rows.map((row) => mapRow(row, includeXml));
  }

  async findByFilters(
    filters: NormalizedTraceabilityFilters
  ): Promise<{ logs: SeniatAuthorizationLogRecord[]; total: number }> {
    const { where, values } = buildWhere(filters);
    const [rowsResult, countResult] = await Promise.all([
      this.pool.query(
        `${BASE_SELECT}
         FROM seniat_authorization_logs l
         JOIN invoices i ON i.id = l.invoice_id
         ${where}
         ORDER BY l.requested_at DESC, l.id DESC
         LIMIT $${values.length + 1} OFFSET $${values.length + 2}`,
        [...values, filters.limit, filters.offset]
      ),
      this.pool.query(
        `SELECT COUNT(*)::int AS total
         FROM seniat_authorization_logs l
         JOIN invoices i ON i.id = l.invoice_id
         ${where}`,
        values
      ),
    ]);
    return {
      logs: rowsResult.rows.map((row) => mapRow(row)),
      total: countResult.rows[0].total,
    };
  }

  async getStatusSummary(
    filters: NormalizedTraceabilityFilters
  ): Promise<Array<{ response_status: string; count: number }>> {
    const { where, values } = buildWhere(filters);
    const result = await this.pool.query(
      `SELECT l.response_status, COUNT(*)::int AS count
       FROM seniat_authorization_logs l
       JOIN invoices i ON i.id = l.invoice_id
       ${where}
       GROUP BY l.response_status`,
      values
    );
    return result.rows.map((row) => ({
      response_status: row.response_status,
      count: row.count,
    }));
  }

  async findById(id: string): Promise<SeniatAuthorizationLogRecord | null> {
    const result = await this.pool.query(
      `${BASE_SELECT}, l.request_xml, l.response_xml
       FROM seniat_authorization_logs l
       JOIN invoices i ON i.id = l.invoice_id
       WHERE l.id = $1`,
      [id]
    );
    return result.rows[0] ? mapRow(result.rows[0], true) : null;
  }
}
