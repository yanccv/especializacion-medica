/**
 * Tipos del módulo Medical Services (servicios prestados por el médico)
 * Medical-System — Consultorio Médico Especializado (Venezuela)
 */

export type ServiceCurrency = 'VES' | 'USD' | 'COP';

export interface MedicalService {
  id: string;
  doctor_id: string;
  doctor_name?: string;
  name: string;
  description: string | null;
  unit_price: number;
  currency: ServiceCurrency;
  /** TRUE: el precio ya incluye el IVA (se desglosa, no se suma encima) */
  includes_iva: boolean;
  is_active: boolean;
  created_at: Date;
  updated_at: Date;
}

export interface MedicalServiceFilters {
  doctor_id?: string;
  search?: string;
  includeInactive?: boolean;
  limit?: number;
  offset?: number;
}

export interface CreateMedicalServiceInput {
  doctor_id: string;
  name: string;
  description?: string | null;
  unit_price: number;
  currency?: ServiceCurrency;
  includes_iva?: boolean;
  is_active?: boolean;
}

export interface UpdateMedicalServiceInput {
  doctor_id?: string;
  name?: string;
  description?: string | null;
  unit_price?: number;
  currency?: ServiceCurrency;
  includes_iva?: boolean;
  is_active?: boolean;
}
