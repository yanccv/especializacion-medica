/**
 * Servicio de reportes de recaudación (Task 4.8)
 * Medical-System — Consultorio Médico Especializado (Venezuela)
 *
 * Principio SRP: valida filtros y coordina la construcción del reporte.
 * Principio DIP: depende de IReportsRepository.
 */

import { IReportsRepository } from './reports.repository.interface';
import {
  buildCollectionReport,
  normalizeCollectionFilters,
  toCollectionCsv,
} from './reports.helpers';
import type {
  CollectionReportFilters,
  CollectionReportResult,
} from './reports.types';

export class ReportsService {
  constructor(private readonly repository: IReportsRepository) {}

  async getCollectionReport(filters: CollectionReportFilters): Promise<CollectionReportResult> {
    try {
      const normalized = normalizeCollectionFilters(filters);
      const [records, statuses, outstanding] = await Promise.all([
        this.repository.getCollectionRecords(normalized),
        this.repository.getInvoiceStatusSummary(normalized),
        this.repository.getOutstandingAmount(normalized),
      ]);
      return { report: buildCollectionReport(records, statuses, normalized, outstanding) };
    } catch (error: any) {
      return { report: null, error: error.message };
    }
  }

  async exportCollectionReportCsv(
    filters: CollectionReportFilters
  ): Promise<{ csv: string | null; error?: string }> {
    const result = await this.getCollectionReport(filters);
    if (result.error || !result.report) {
      return { csv: null, error: result.error ?? 'No se pudo generar el reporte' };
    }
    return { csv: toCollectionCsv(result.report.records) };
  }

  async getSeniatLogsSummary(): Promise<{ logs: Array<{ status: string; count: number }>; error?: string }> {
    try {
      return { logs: await this.repository.getSeniatLogsSummary() };
    } catch (error: any) {
      return { logs: [], error: error.message };
    }
  }
}
