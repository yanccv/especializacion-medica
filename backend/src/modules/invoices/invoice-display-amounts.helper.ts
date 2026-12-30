/**
 * Enriquecimiento de facturas con los montos en las monedas configuradas
 * Medical-System — Consultorio Médico Especializado (Venezuela)
 *
 * Principio SRP: obtiene el contexto de configuración y calcula las
 * equivalencias de cada factura sin alterar sus campos existentes.
 */

import { AuthenticatedRequest } from '../auth/auth.controller';
import {
  ActiveCurrencyRate,
  buildInvoiceDisplayAmounts,
  InvoiceDisplayAmount,
  InvoiceDisplayCurrency,
  InvoicePaymentRateHint,
} from './invoice-currency-conversion';

export interface InvoiceDisplayContext {
  currencies: InvoiceDisplayCurrency[];
  rates: ActiveCurrencyRate[];
}

interface InvoiceWithPayments {
  currency: string;
  total: number;
  payments?: InvoicePaymentRateHint[];
}

export async function loadInvoiceDisplayContext(
  req: AuthenticatedRequest
): Promise<InvoiceDisplayContext> {
  let currencies: InvoiceDisplayCurrency[] = [];
  let rates: ActiveCurrencyRate[] = [];

  try {
    const clinicService = req.app.locals.clinicService;
    if (clinicService?.getActiveConfig) {
      const { config } = await clinicService.getActiveConfig();
      if (Array.isArray(config?.invoice_currencies)) {
        currencies = config.invoice_currencies as InvoiceDisplayCurrency[];
      }
    }
  } catch {
    // Sin configuración disponible se usa solo la moneda de la factura
  }

  try {
    const currencyRateService = req.app.locals.currencyRateService;
    if (currencyRateService?.findActive) {
      const result = await currencyRateService.findActive();
      rates = result?.rates ?? [];
    }
  } catch {
    // Sin tasas configuradas se usa el respaldo de pagos
  }

  return { currencies, rates };
}

export function attachInvoiceDisplayAmounts<T extends InvoiceWithPayments>(
  invoice: T,
  ctx: InvoiceDisplayContext
): T & { display_amounts: InvoiceDisplayAmount[] } {
  return {
    ...invoice,
    display_amounts: buildInvoiceDisplayAmounts(
      invoice.total,
      (String(invoice.currency).trim().toUpperCase() || 'VES') as InvoiceDisplayCurrency,
      ctx.currencies,
      ctx.rates,
      invoice.payments ?? []
    ),
  };
}

export async function enrichInvoicesWithDisplayAmounts<T extends InvoiceWithPayments>(
  req: AuthenticatedRequest,
  invoices: T[]
): Promise<Array<T & { display_amounts: InvoiceDisplayAmount[] }>> {
  const ctx = await loadInvoiceDisplayContext(req);
  return invoices.map((invoice) => attachInvoiceDisplayAmounts(invoice, ctx));
}
