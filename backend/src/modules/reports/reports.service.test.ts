/**
 * Pruebas TDD del servicio y controladores de reportes (Task 4.8)
 */

import { ReportsService } from './reports.service';
import {
  exportCollectionReportCsvController,
  getAdminReportsController,
  getCollectionReportController,
} from './reports.controller';

const sampleRecords = [
  {
    paid_at: '2026-12-24T10:00:00.000Z',
    invoice_number: 'A-00000001',
    customer_name: 'Juan Pérez',
    invoice_currency: 'VES',
    payment_currency: 'VES',
    method: 'cash',
    amount: 50,
    exchange_rate: 1,
    amount_in_invoice_currency: 50,
    reference: 'EF-01',
    invoice_status: 'paid',
  },
];

function buildService() {
  const repo: any = {
    getCollectionRecords: jest.fn().mockResolvedValue(sampleRecords),
    getInvoiceStatusSummary: jest.fn().mockResolvedValue([{ status: 'paid', count: 1, total: 50 }]),
    getOutstandingAmount: jest.fn().mockResolvedValue(0),
    getSeniatLogsSummary: jest.fn().mockResolvedValue([{ status: 'accepted', count: 1 }]),
  };
  return { service: new ReportsService(repo), repo };
}

describe('ReportsService.getCollectionReport', () => {
  it('normaliza filtros, consulta el repositorio y construye el reporte', async () => {
    const { service, repo } = buildService();
    const result = await service.getCollectionReport({
      date_from: '2026-12-01',
      date_to: '2026-12-31',
      currency: 'VES',
      group_by: 'month',
    });

    expect(result.error).toBeUndefined();
    expect(repo.getCollectionRecords).toHaveBeenCalledWith(
      expect.objectContaining({ currency: 'VES', group_by: 'month' })
    );
    expect(result.report?.summary.total_collected).toBe(50);
    expect(result.report?.series).toEqual([{ key: '2026-12', total_collected: 50, payments_count: 1 }]);
    expect(result.report?.records).toHaveLength(1);
    expect(result.report?.records[0].paid_at).toBe('2026-12-24T10:00:00.000Z');
  });

  it('devuelve error controlado ante filtros inválidos sin consultar la BD', async () => {
    const { service, repo } = buildService();
    const result = await service.getCollectionReport({ currency: 'EUR' });
    expect(result.error).toMatch(/moneda/i);
    expect(repo.getCollectionRecords).not.toHaveBeenCalled();
  });

  it('exporta el reporte a CSV reutilizando los mismos filtros', async () => {
    const { service } = buildService();
    const exported = await service.exportCollectionReportCsv({ currency: 'VES' });
    const csv = exported.csv ?? '';
    expect(csv).toContain('fecha_pago,invoice_number,customer_name');
    expect(csv).toContain('A-00000001');
    expect(csv).toContain('Juan Pérez');
  });
});

describe('report controllers', () => {
  it('responde JSON con el reporte de recaudación', async () => {
    const report = { summary: { total_collected: 50 } };
    const req: any = {
      query: { currency: 'VES' },
      app: { locals: { reportsService: { getCollectionReport: jest.fn().mockResolvedValue({ report }) } } },
    };
    const res: any = { status: jest.fn().mockReturnThis(), json: jest.fn() };
    await getCollectionReportController(req, res);
    expect(res.json).toHaveBeenCalledWith({ success: true, data: report });
    expect(res.status).toHaveBeenCalledWith(200);
  });

  it('responde 400 cuando los filtros son inválidos', async () => {
    const req: any = {
      query: { date_from: 'invalida' },
      app: { locals: { reportsService: { getCollectionReport: jest.fn().mockResolvedValue({ report: null, error: 'Fecha inválida' }) } } },
    };
    const res: any = { status: jest.fn().mockReturnThis(), json: jest.fn() };
    await getCollectionReportController(req, res);
    expect(res.status).toHaveBeenCalledWith(400);
  });

  it('descarga el CSV con cabeceras de attachment', async () => {
    const csv = 'fecha_pago,invoice_number\r\n2026-12-24,A-00000001';
    const req: any = {
      query: { currency: 'VES' },
      app: { locals: { reportsService: { exportCollectionReportCsv: jest.fn().mockResolvedValue({ csv }) } } },
    };
    const res: any = { status: jest.fn().mockReturnThis(), setHeader: jest.fn(), send: jest.fn() };
    await exportCollectionReportCsvController(req, res);
    expect(res.setHeader).toHaveBeenCalledWith('Content-Type', 'text/csv; charset=utf-8');
    expect(res.setHeader).toHaveBeenCalledWith(
      'Content-Disposition',
      expect.stringContaining('attachment; filename="reporte-recaudacion-')
    );
    expect(res.send).toHaveBeenCalledWith(csv);
  });

  it('combina recaudación, actividad y logs SENIAT en el reporte administrativo', async () => {
    const collection = { summary: { total_collected: 50 } };
    const stats = { total_invoices: 1 };
    const seniatLogs = [{ status: 'accepted', count: 1 }];
    const req: any = {
      query: {},
      app: {
        locals: {
          reportsService: {
            getCollectionReport: jest.fn().mockResolvedValue({ report: collection }),
            getSeniatLogsSummary: jest.fn().mockResolvedValue({ logs: seniatLogs }),
          },
          adminService: { getAdminStats: jest.fn().mockResolvedValue({ stats }) },
        },
      },
    };
    const res: any = { status: jest.fn().mockReturnThis(), json: jest.fn() };
    await getAdminReportsController(req, res);
    expect(res.json).toHaveBeenCalledWith({
      success: true,
      data: { collection, activity: stats, seniat_logs: seniatLogs },
    });
  });
});
