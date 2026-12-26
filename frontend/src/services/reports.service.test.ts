import { describe, it, expect, vi, beforeEach } from 'vitest';
import api from './api';
import { reportsService, CollectionReportFilters } from './reports.service';

vi.mock('./api', () => ({
  default: { get: vi.fn() },
}));

describe('reportsService', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('solicita el reporte con los filtros y devuelve los datos', async () => {
    const report = { summary: { total_collected: 116 } };
    vi.mocked(api.get).mockResolvedValue({ data: { success: true, data: report } } as any);

    const filters: CollectionReportFilters = {
      date_from: '2026-12-01',
      date_to: '2026-12-31',
      currency: 'VES',
      group_by: 'day',
    };
    const result = await reportsService.getCollectionReport(filters);

    expect(api.get).toHaveBeenCalledWith('/invoices/reports', { params: filters });
    expect(result).toBe(report);
  });

  it('descarga el CSV de recaudación como blob', async () => {
    const blob = new Blob(['fecha_pago,invoice_number'], { type: 'text/csv' });
    vi.mocked(api.get).mockResolvedValue({ data: blob } as any);

    const result = await reportsService.exportCsv({ currency: 'VES' });

    expect(api.get).toHaveBeenCalledWith('/invoices/reports/export', {
      params: { currency: 'VES' },
      responseType: 'blob',
    });
    expect(result).toBe(blob);
  });
});
