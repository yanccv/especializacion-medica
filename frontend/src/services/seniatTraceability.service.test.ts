import { describe, it, expect, vi, beforeEach } from 'vitest';
import api from './api';
import { seniatTraceabilityService, SeniatTraceabilityFilters } from './seniatTraceability.service';

vi.mock('./api', () => ({
  default: { get: vi.fn() },
}));

describe('seniatTraceabilityService', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('obtiene el historial de intentos de una factura', async () => {
    const logs = [{ id: 'log-1', response_status: 'accepted' }];
    vi.mocked(api.get).mockResolvedValue({ data: { success: true, data: logs } } as any);

    const result = await seniatTraceabilityService.getInvoiceLogs('invoice-1');

    expect(api.get).toHaveBeenCalledWith('/invoices/invoice-1/seniat-logs');
    expect(result).toBe(logs);
  });

  it('obtiene la trazabilidad global con filtros, paginación y resumen', async () => {
    const logs = [{ id: 'log-1', response_status: 'rejected' }];
    const meta = { total: 1, limit: 20, offset: 0, summary: { total: 1, accepted: 0, rejected: 1, error: 0, success_rate: 0 } };
    vi.mocked(api.get).mockResolvedValue({ data: { success: true, data: logs, meta } } as any);

    const filters: SeniatTraceabilityFilters = { status: 'rejected', invoice_number: 'A-00000001', limit: 20 };
    const result = await seniatTraceabilityService.getAdminLogs(filters);

    expect(api.get).toHaveBeenCalledWith('/admin/seniat-logs', { params: filters });
    expect(result.logs).toBe(logs);
    expect(result.meta).toBe(meta);
  });

  it('obtiene el detalle completo de un intento con XML', async () => {
    const log = { id: 'log-1', request_xml: '<Factura/>', response_xml: '<Ok/>' };
    vi.mocked(api.get).mockResolvedValue({ data: { success: true, data: log } } as any);

    const result = await seniatTraceabilityService.getLogDetail('log-1');

    expect(api.get).toHaveBeenCalledWith('/admin/seniat-logs/log-1');
    expect(result).toBe(log);
  });
});
