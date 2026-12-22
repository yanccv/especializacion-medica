export interface InvoiceSeries {
  id: string;
  clinic_config_id: string | null;
  series_code: string;
  establishment_code: string | null;
  point_of_sale: string | null;
  last_number: number;
  is_active: boolean;
  created_at: Date;
}

export interface CreateInvoiceSeriesInput {
  clinic_config_id?: string | null;
  series_code: string;
  establishment_code?: string | null;
  point_of_sale?: string | null;
  last_number?: number;
  is_active?: boolean;
}

export interface UpdateInvoiceSeriesInput {
  establishment_code?: string | null;
  point_of_sale?: string | null;
  is_active?: boolean;
}

export interface InvoiceSeriesListResult {
  series: InvoiceSeries[];
  total: number;
}
