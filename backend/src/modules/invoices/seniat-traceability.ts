/**
 * Funciones puras de trazabilidad de autorizaciones SENIAT (Task 4.9)
 * Medical-System — Consultorio Médico Especializado (Venezuela)
 *
 * Principio SRP: validación y agregación sin BD ni HTTP.
 */

export type SeniatResponseStatus = 'accepted' | 'rejected' | 'error';

export interface TraceabilityFiltersInput {
  status?: string;
  invoice_id?: string;
  invoice_number?: string;
  date_from?: string;
  date_to?: string;
  limit?: string | number;
  offset?: string | number;
}

export interface NormalizedTraceabilityFilters {
  status?: SeniatResponseStatus;
  invoice_id?: string;
  invoice_number?: string;
  date_from?: string;
  date_to?: string;
  limit: number;
  offset: number;
}

export interface SeniatLogSummary {
  total: number;
  accepted: number;
  rejected: number;
  error: number;
  success_rate: number;
}

const STATUSES: readonly SeniatResponseStatus[] = ['accepted', 'rejected', 'error'];
const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function validateSeniatLogId(id: string): boolean {
  return UUID_REGEX.test((id || '').trim());
}

function parseDate(value: string, endOfDay: boolean): string {
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    const date = new Date(`${value}T00:00:00.000Z`);
    if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value) {
      throw new Error('Fecha de trazabilidad inválida');
    }
    return endOfDay ? `${value}T23:59:59.999Z` : `${value}T00:00:00.000Z`;
  }
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    throw new Error('Fecha de trazabilidad inválida');
  }
  return date.toISOString();
}

export function normalizeTraceabilityFilters(
  filters: TraceabilityFiltersInput = {}
): NormalizedTraceabilityFilters {
  const result: NormalizedTraceabilityFilters = { limit: 50, offset: 0 };

  if (filters.status) {
    const status = filters.status.trim().toLowerCase() as SeniatResponseStatus;
    if (!STATUSES.includes(status)) {
      throw new Error('Estado de trazabilidad no válido. Use accepted, rejected o error');
    }
    result.status = status;
  }

  if (filters.invoice_id) {
    const id = filters.invoice_id.trim();
    if (!UUID_REGEX.test(id)) {
      throw new Error('ID de factura inválido');
    }
    result.invoice_id = id;
  }

  if (filters.invoice_number) {
    result.invoice_number = filters.invoice_number.trim().slice(0, 50);
  }

  if (filters.date_from) {
    result.date_from = parseDate(filters.date_from, false);
  }
  if (filters.date_to) {
    result.date_to = parseDate(filters.date_to, true);
  }
  if (result.date_from && result.date_to && result.date_from > result.date_to) {
    throw new Error('El rango de fechas es inválido: date_from debe ser anterior a date_to');
  }

  const limit = filters.limit === undefined ? 50 : Number(filters.limit);
  if (!Number.isInteger(limit) || limit < 1 || limit > 100) {
    throw new Error('El límite debe estar entre 1 y 100');
  }
  result.limit = limit;

  const offset = filters.offset === undefined ? 0 : Number(filters.offset);
  if (!Number.isInteger(offset) || offset < 0) {
    throw new Error('El desplazamiento debe ser un entero mayor o igual a cero');
  }
  result.offset = offset;

  return result;
}

export function summarizeSeniatLogs(
  logs: ReadonlyArray<{ response_status: string }>
): SeniatLogSummary {
  let accepted = 0;
  let rejected = 0;
  let error = 0;

  for (const log of logs) {
    if (log.response_status === 'accepted') accepted += 1;
    else if (log.response_status === 'rejected') rejected += 1;
    else if (log.response_status === 'error') error += 1;
  }

  const total = logs.length;
  return {
    total,
    accepted,
    rejected,
    error,
    success_rate: total > 0 ? Math.round((accepted / total) * 10000) / 100 : 0,
  };
}
