/**
 * Interfaz del repositorio de trazabilidad SENIAT (DIP)
 */

import type { SeniatAuthorizationLogRecord } from './seniat-authorization-log.repository';
import type { NormalizedTraceabilityFilters } from './seniat-traceability';

export interface ISeniatTraceabilityRepository {
  findByInvoiceId(
    invoiceId: string,
    includeXml?: boolean
  ): Promise<SeniatAuthorizationLogRecord[]>;
  findByFilters(
    filters: NormalizedTraceabilityFilters
  ): Promise<{ logs: SeniatAuthorizationLogRecord[]; total: number }>;
  getStatusSummary(
    filters: NormalizedTraceabilityFilters
  ): Promise<Array<{ response_status: string; count: number }>>;
  findById(id: string): Promise<SeniatAuthorizationLogRecord | null>;
}
