/**
 * Controladores de reportes de recaudación (Task 4.8)
 * Medical-System — Consultorio Médico Especializado (Venezuela)
 */

import { Response } from 'express';
import { AuthenticatedRequest } from '../auth/auth.controller';
import { ReportsService } from './reports.service';
import { AdminService } from '../admin/admin.service';
import type { CollectionReportFilters } from './reports.types';

function readFilters(query: Record<string, unknown>): CollectionReportFilters {
  return {
    date_from: query.date_from ? String(query.date_from) : undefined,
    date_to: query.date_to ? String(query.date_to) : undefined,
    currency: query.currency ? String(query.currency) : undefined,
    method: query.method ? String(query.method) : undefined,
    group_by: query.group_by ? String(query.group_by) : undefined,
  };
}

/**
 * GET /api/v1/invoices/reports
 * GET /api/v1/admin/reports (parte del reporte global)
 */
export async function getCollectionReportController(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  const service: ReportsService = req.app.locals.reportsService;
  try {
    const result = await service.getCollectionReport(readFilters(req.query));
    if (result.error) {
      res.status(400).json({ error: result.error });
      return;
    }
    res.status(200).json({ success: true, data: result.report });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
}

/**
 * GET /api/v1/invoices/reports/export
 * Descarga CSV de recaudación con los mismos filtros
 */
export async function exportCollectionReportCsvController(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  const service: ReportsService = req.app.locals.reportsService;
  try {
    const result = await service.exportCollectionReportCsv(readFilters(req.query));
    if (result.error || result.csv === null) {
      res.status(400).json({ error: result.error ?? 'No se pudo exportar el reporte' });
      return;
    }
    const stamp = new Date().toISOString().slice(0, 10);
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="reporte-recaudacion-${stamp}.csv"`);
    res.status(200).send(result.csv);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
}

/**
 * GET /api/v1/admin/reports
 * Reporte global de facturación, recaudación, actividad y autorizaciones SENIAT
 */
export async function getAdminReportsController(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  const service: ReportsService = req.app.locals.reportsService;
  const adminService: AdminService = req.app.locals.adminService;
  try {
    const [collectionResult, logsResult, statsResult] = await Promise.all([
      service.getCollectionReport(readFilters(req.query)),
      service.getSeniatLogsSummary(),
      adminService.getAdminStats(),
    ]);

    if (collectionResult.error) {
      res.status(400).json({ error: collectionResult.error });
      return;
    }
    if (statsResult.error) {
      res.status(500).json({ error: statsResult.error });
      return;
    }

    res.json({
      success: true,
      data: {
        collection: collectionResult.report,
        activity: statsResult.stats,
        seniat_logs: logsResult.logs,
      },
    });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
}
