/**
 * Validación pura de servicios médicos — SRP
 * Medical-System — Consultorio Médico Especializado (Venezuela)
 */

import {
  CreateMedicalServiceInput,
  ServiceCurrency,
  UpdateMedicalServiceInput,
} from './medical-services.types';

export interface NormalizedMedicalServiceInput {
  doctor_id?: string;
  name?: string;
  description?: string | null;
  unit_price?: number;
  currency?: ServiceCurrency;
  includes_iva?: boolean;
  is_active?: boolean;
}

const VALID_CURRENCIES: ServiceCurrency[] = ['VES', 'USD', 'COP'];

export function normalizeMedicalServiceInput(
  input: CreateMedicalServiceInput | UpdateMedicalServiceInput
): { value?: NormalizedMedicalServiceInput; error?: string } {
  if (!input || typeof input !== 'object') {
    return { error: 'Datos de servicio inválidos' };
  }

  const value: NormalizedMedicalServiceInput = {};

  if ('doctor_id' in input && input.doctor_id !== undefined) {
    if (typeof input.doctor_id !== 'string' || input.doctor_id.trim().length === 0) {
      return { error: 'El médico es requerido' };
    }
    value.doctor_id = input.doctor_id.trim();
  }

  if ('name' in input && input.name !== undefined) {
    if (typeof input.name !== 'string' || input.name.trim().length === 0) {
      return { error: 'El nombre del servicio es requerido' };
    }
    value.name = input.name.trim().slice(0, 200);
  }

  if ('description' in input) {
    value.description = input.description
      ? String(input.description).trim() || null
      : null;
  }

  if ('unit_price' in input && input.unit_price !== undefined) {
    const price = Number(input.unit_price);
    if (!Number.isFinite(price) || price < 0) {
      return { error: 'El precio unitario debe ser mayor o igual a cero' };
    }
    value.unit_price = Math.round(price * 100) / 100;
  }

  if ('currency' in input && input.currency !== undefined) {
    const currency = String(input.currency).toUpperCase() as ServiceCurrency;
    if (!VALID_CURRENCIES.includes(currency)) {
      return { error: 'Moneda no válida. Use VES, USD o COP' };
    }
    value.currency = currency;
  }

  if ('includes_iva' in input && input.includes_iva !== undefined) {
    value.includes_iva = Boolean(input.includes_iva);
  }

  if ('is_active' in input && input.is_active !== undefined) {
    value.is_active = Boolean(input.is_active);
  }

  return { value };
}
