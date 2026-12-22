import { CreateInvoiceSeriesInput, InvoiceSeries, InvoiceSeriesListResult, UpdateInvoiceSeriesInput } from './invoice-series.types';

export interface IInvoiceSeriesRepository {
  list(clinicConfigId?: string): Promise<InvoiceSeriesListResult>;
  findById(id: string): Promise<InvoiceSeries | null>;
  findActive(clinicConfigId?: string): Promise<InvoiceSeries | null>;
  findByCode(seriesCode: string, clinicConfigId?: string | null): Promise<InvoiceSeries | null>;
  create(input: CreateInvoiceSeriesInput): Promise<InvoiceSeries>;
  update(id: string, input: UpdateInvoiceSeriesInput): Promise<InvoiceSeries | null>;
  /** Incrementa y devuelve el siguiente número para la serie (uso transaccional externo). */
  reserveNextNumber(client: any, id: string): Promise<{ series_code: string; number: number } | null>;
}
