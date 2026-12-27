/**
 * Cálculo de IVA configurable y retención ISLR (Task 4.6 + servicios médicos)
 * Medical-System — Consultorio Médico Especializado (Venezuela)
 *
 * Principio SRP: función pura de cálculo tributario, sin acceso a BD ni HTTP.
 * Si un ítem proviene de un servicio con `includes_iva = true`, el precio ya
 * contiene el impuesto: se desglosa (base = precio / (1 + tasa), IVA = precio - base).
 * La retención ISLR se aplica solo si se solicita, sobre el subtotal (sin IVA).
 */

import type { TaxType } from './invoices.types';

export interface InvoiceTaxItemInput {
  description?: string;
  quantity: number;
  unit_price: number;
  tax_rate?: number;
  /** TRUE cuando el precio ya incluye el IVA (servicios médicos) */
  includes_iva?: boolean;
}

export interface InvoiceTaxCalculationInput {
  items: InvoiceTaxItemInput[];
  /** Tasa de IVA por defecto (servicio IVA vigente o snapshot de clinic_config.tax_rate) */
  defaultTaxRate: number;
  /** Porcentaje de retención ISLR sobre el subtotal (0..100) */
  retentionRate?: number;
  /** Monto de retención ISLR explícito; tiene prioridad sobre retentionRate */
  retentionAmount?: number;
}

export interface InvoiceTaxLineResult {
  tax_type: TaxType;
  rate: number;
  base_amount: number;
  amount: number;
}

export interface InvoiceTaxCalculation {
  subtotal: number;
  /** Tasa efectiva de IVA (porcentaje); coincide con la tasa única cuando todos los ítems comparten tasa */
  taxRate: number;
  taxAmount: number;
  retentionRate: number;
  retentionAmount: number;
  total: number;
  itemLines: Array<{ lineTotal: number; taxRate: number; taxAmount: number }>;
  taxLines: InvoiceTaxLineResult[];
}

function round2(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

function assertPercentage(value: number, label: string): void {
  if (!Number.isFinite(value) || value < 0 || value > 100) {
    throw new Error(`La tasa de ${label} debe estar entre 0 y 100`);
  }
}

export function calculateInvoiceTaxes(input: InvoiceTaxCalculationInput): InvoiceTaxCalculation {
  const defaultTaxRate = Number(input.defaultTaxRate);
  assertPercentage(defaultTaxRate, 'IVA');

  const retentionRate = input.retentionRate === undefined ? 0 : Number(input.retentionRate);
  assertPercentage(retentionRate, 'retención ISLR');

  const items = input.items || [];
  let subtotal = 0;
  let taxAmount = 0;
  const itemLines: InvoiceTaxCalculation['itemLines'] = [];

  for (const item of items) {
    const quantity = Number(item.quantity);
    const unitPrice = Number(item.unit_price);
    if (!Number.isFinite(quantity) || quantity <= 0 || !Number.isFinite(unitPrice) || unitPrice < 0) {
      throw new Error('Cantidad y precio unitario de cada ítem deben ser válidos');
    }
    const itemRate = item.tax_rate === undefined ? defaultTaxRate : Number(item.tax_rate);
    assertPercentage(itemRate, 'IVA del ítem');

    const grossLine = round2(quantity * unitPrice);
    let lineTotal: number;
    let lineTax: number;
    if (item.includes_iva) {
      // Precio con IVA incluido: base + impuesto = grossLine
      lineTotal = round2(grossLine / (1 + itemRate / 100));
      lineTax = round2(grossLine - lineTotal);
    } else {
      lineTotal = grossLine;
      lineTax = round2(lineTotal * (itemRate / 100));
    }
    subtotal = round2(subtotal + lineTotal);
    taxAmount = round2(taxAmount + lineTax);
    itemLines.push({ lineTotal, taxRate: itemRate, taxAmount: lineTax });
  }

  let retentionAmount: number;
  if (input.retentionAmount !== undefined) {
    retentionAmount = Number(input.retentionAmount);
    if (!Number.isFinite(retentionAmount) || retentionAmount < 0 || retentionAmount > round2(subtotal + taxAmount)) {
      throw new Error('El monto de retención ISLR debe estar entre 0 y el total de la factura');
    }
    retentionAmount = round2(retentionAmount);
  } else {
    retentionAmount = round2(subtotal * (retentionRate / 100));
  }

  const grossTotal = round2(subtotal + taxAmount);
  if (retentionAmount > grossTotal) {
    throw new Error('El monto de retención ISLR debe estar entre 0 y el total de la factura');
  }

  const taxRate = subtotal > 0 ? round2((taxAmount / subtotal) * 100) : defaultTaxRate;
  const total = round2(grossTotal - retentionAmount);

  const taxLines: InvoiceTaxLineResult[] = [];
  if (taxAmount > 0) {
    taxLines.push({ tax_type: 'VAT', rate: taxRate, base_amount: subtotal, amount: taxAmount });
  }
  if (retentionAmount > 0) {
    taxLines.push({
      tax_type: 'ISLR_WITHHOLDING',
      rate: subtotal > 0 ? round2((retentionAmount / subtotal) * 100) : 0,
      base_amount: subtotal,
      amount: retentionAmount,
    });
  }

  return {
    subtotal,
    taxRate,
    taxAmount,
    retentionRate,
    retentionAmount,
    total,
    itemLines,
    taxLines,
  };
}
