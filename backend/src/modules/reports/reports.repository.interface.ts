/**
 * Interfaz del repositorio de reportes (DIP)
 */

import type {
  CollectionRecord,
  InvoiceStatusCount,
  NormalizedCollectionFilters,
} from './reports.types';

export interface IReportsRepository {
  getCollectionRecords(filters: NormalizedCollectionFilters): Promise<CollectionRecord[]>;
  getInvoiceStatusSummary(filters: NormalizedCollectionFilters): Promise<InvoiceStatusCount[]>;
  getOutstandingAmount(filters: NormalizedCollectionFilters): Promise<number>;
  getSeniatLogsSummary(): Promise<Array<{ status: string; count: number }>>;
}
