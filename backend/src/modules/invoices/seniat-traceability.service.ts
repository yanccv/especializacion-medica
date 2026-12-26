/**
 * Servicio de trazabilidad de autorizaciones SENIAT (Task 4.9)
 * Medical-System — Consultorio Médico Especializado (Venezuela)
 *
 * Principio SRP: valida filtros y coordina la consulta de logs y resúmenes.
 * Principio DIP: depende de ISeniatTraceabilityRepository.
 */

import type { SeniatAuthorizationLogRecord } from './seniat-authorization-log.repository';
import type { ISeniatTraceabilityRepository } from './seniat-traceability.repository.interface';
import {
  normalizeTraceabilityFilters,
  summarizeSeniatLogs,
  validateSeniatLogId,
} from './seniat-traceability';
import type {
  SeniatLogSummary,
  TraceabilityFiltersInput,
} from './seniat-traceability';

export interface SeniatTraceabilityListResult {
  logs: SeniatAuthorizationLogRecord[];
  total: number;
  limit: number;
  offset: number;
  summary: SeniatLogSummary;
  error?: string;
}

export class SeniatTraceabilityService {
  constructor(private readonly repository: ISeniatTraceabilityRepository) {}

  async getInvoiceLogs(
    invoiceId: string,
    includeXml = false
  ): Promise<{ logs: SeniatAuthorizationLogRecord[]; error?: string }> {
    if (!validateSeniatLogId(invoiceId)) {
      return { logs: [], error: 'ID de factura inválido' };
    }
    try {
      return { logs: await this.repository.findByInvoiceId(invoiceId, includeXml) };
    } catch (error: any) {
      return { logs: [], error: error.message };
    }
  }

  async getLogs(filters: TraceabilityFiltersInput): Promise<SeniatTraceabilityListResult> {
    try {
      const normalized = normalizeTraceabilityFilters(filters);
      const [page, statusCounts] = await Promise.all([
        this.repository.findByFilters(normalized),
        this.repository.getStatusSummary(normalized),
      ]);
      const statusList = statusCounts.flatMap((row) =>
        Array.from({ length: row.count }, () => ({ response_status: row.response_status }))
      );
      return {
        logs: page.logs,
        total: page.total,
        limit: normalized.limit,
        offset: normalized.offset,
        summary: summarizeSeniatLogs(statusList),
      };
    } catch (error: any) {
      return {
        logs: [],
        total: 0,
        limit: 50,
        offset: 0,
        summary: summarizeSeniatLogs([]),
        error: error.message,
      };
    }
  }

  async getLogById(
    id: string
  ): Promise<{ log: SeniatAuthorizationLogRecord | null; error?: string }> {
    if (!validateSeniatLogId(id)) {
      return { log: null, error: 'ID de intento de autorización inválido' };
    }
    try {
      const log = await this.repository.findById(id);
      if (!log) {
        return { log: null, error: 'Intento de autorización no encontrado' };
      }
      return { log };
    } catch (error: any) {
      return { log: null, error: error.message };
    }
  }
}
