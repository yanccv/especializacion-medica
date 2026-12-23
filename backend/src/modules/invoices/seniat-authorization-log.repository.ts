/**
 * Repositorio de logs de autorización SENIAT (Task 4.4)
 * Medical-System — Consultorio Médico Especializado (Venezuela)
 *
 * Principio SRP: persiste la trazabilidad de cada envío al SENIAT.
 */

import { Pool } from 'pg';
import type { SeniatSubmissionLogEntry } from './seniat-submission.service';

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
}
