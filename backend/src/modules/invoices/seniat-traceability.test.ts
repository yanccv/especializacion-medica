/**
 * Pruebas TDD de normalización y resumen de trazabilidad SENIAT (Task 4.9)
 */

import {
  normalizeTraceabilityFilters,
  summarizeSeniatLogs,
  validateSeniatLogId,
} from './seniat-traceability';

describe('normalizeTraceabilityFilters', () => {
  it('aplica valores por defecto y normaliza fechas inclusivas', () => {
    expect(normalizeTraceabilityFilters({})).toEqual({
      limit: 50,
      offset: 0,
    });
    expect(normalizeTraceabilityFilters({
      date_from: '2026-12-01',
      date_to: '2026-12-26',
      status: 'ACCEPTED',
      limit: '10',
      offset: '5',
    })).toEqual({
      date_from: '2026-12-01T00:00:00.000Z',
      date_to: '2026-12-26T23:59:59.999Z',
      status: 'accepted',
      limit: 10,
      offset: 5,
    });
  });

  it('rechaza estados, fechas y paginación inválidos', () => {
    expect(() => normalizeTraceabilityFilters({ status: 'pending' })).toThrow(/estado/i);
    expect(() => normalizeTraceabilityFilters({ date_from: 'no-fecha' })).toThrow(/fecha/i);
    expect(() => normalizeTraceabilityFilters({ date_from: '2026-12-20', date_to: '2026-12-10' })).toThrow(/rango/i);
    expect(() => normalizeTraceabilityFilters({ limit: '200' })).toThrow(/límite/i);
    expect(() => normalizeTraceabilityFilters({ offset: '-1' })).toThrow(/desplazamiento/i);
  });
});

describe('summarizeSeniatLogs', () => {
  it('calcula totales por estado y tasa de aceptación', () => {
    expect(summarizeSeniatLogs([
      { response_status: 'accepted' },
      { response_status: 'accepted' },
      { response_status: 'rejected' },
      { response_status: 'error' },
    ] as any)).toEqual({
      total: 4,
      accepted: 2,
      rejected: 1,
      error: 1,
      success_rate: 50,
    });
  });

  it('devuelve ceros sin registros', () => {
    expect(summarizeSeniatLogs([])).toEqual({
      total: 0,
      accepted: 0,
      rejected: 0,
      error: 0,
      success_rate: 0,
    });
  });
});

describe('validateSeniatLogId', () => {
  it('acepta UUID válidos y rechaza otros valores', () => {
    expect(validateSeniatLogId('550e8400-e29b-41d4-a716-446655440000')).toBe(true);
    expect(validateSeniatLogId('no-uuid')).toBe(false);
  });
});
