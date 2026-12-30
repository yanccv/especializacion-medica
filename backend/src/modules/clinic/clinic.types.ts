/**
 * Tipos e interfaces del módulo Clinic (Configuración del consultorio)
 * Medical-System — Consultorio Médico Especializado (Venezuela)
 * 
 * Principio ISP: Interfaces específicas para este dominio, no generales.
 */

/**
 * Monedas soportadas para el arancel del consultorio
 */
export type Currency = 'VES' | 'USD' | 'COP';

/**
 * Entidad de configuración del consultorio
 * Representa una fila de la tabla clinic_config
 */
export interface ClinicConfig {
  id: string;
  name: string;
  rif: string;           // RIF del consultorio (J-00000000-0)
  address: string;
  city?: string;
  state?: string;
  phone?: string;
  whatsapp?: string;     // +58XXXXXXXXXX
  email?: string;
  specialty_id?: string;
  consultation_fee: number; // Arancel en moneda configurada
  currency: Currency;    // VES, USD o COP
  invoice_currencies?: Currency[]; // Monedas que aparecen en la factura física
  tax_rate: number;      // Tasa de IVA (porcentaje, ej. 16.00)
  mpps_registration?: string;
  license_number?: string;
  establishment_code?: string;
  point_of_sale?: string;
  is_active: boolean;
  created_at: Date;
  updated_at: Date;
}

/**
 * Datos para crear un consultorio
 */
export interface CreateClinicConfigInput {
  name: string;
  rif: string;
  address: string;
  city?: string;
  state?: string;
  phone?: string;
  whatsapp?: string;
  email?: string;
  specialty_id?: string;
  consultation_fee: number;
  currency?: Currency;
  invoice_currencies?: Currency[];
  tax_rate?: number;
  mpps_registration?: string;
  license_number?: string;
  establishment_code?: string;
  point_of_sale?: string;
}

/**
 * Datos para actualizar un consultorio
 */
export interface UpdateClinicConfigInput {
  name?: string;
  rif?: string;
  address?: string;
  city?: string;
  state?: string;
  phone?: string;
  whatsapp?: string;
  email?: string;
  specialty_id?: string;
  consultation_fee?: number;
  currency?: Currency;
  invoice_currencies?: Currency[];
  tax_rate?: number;
  mpps_registration?: string;
  license_number?: string;
  establishment_code?: string;
  point_of_sale?: string;
}

/**
 * Resultado de búsqueda de configuración
 */
export interface ClinicConfigResult {
  config: ClinicConfig | null;
  error?: string;
}

/**
 * Configuración JWT (para servicios que la necesiten)
 */
export interface JwtConfig {
  accessSecret: string;
  refreshSecret: string;
  accessExpiresIn: string;
  refreshExpiresIn: string;
}