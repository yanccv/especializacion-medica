/**
 * Validación de las monedas que aparecen en la factura física
 * Medical-System — Consultorio Médico Especializado (Venezuela)
 *
 * Principio SRP: función pura de validación/normalización, sin BD ni HTTP.
 */

export const CLINIC_CURRENCIES = ['VES', 'USD', 'COP'] as const;
export type ClinicCurrency = typeof CLINIC_CURRENCIES[number];

/**
 * Normaliza la lista de monedas configuradas para mostrar en las facturas.
 * Siempre incluye la moneda principal y descarta duplicados conservando el orden.
 */
export function normalizeInvoiceCurrencies(
  input: unknown,
  mainCurrency: ClinicCurrency
): ClinicCurrency[] {
  if (input === undefined || input === null) {
    return [mainCurrency];
  }
  if (!Array.isArray(input)) {
    throw new Error('El campo invoice_currencies debe ser una lista de monedas');
  }
  if (input.length === 0) {
    return [mainCurrency];
  }

  const valid = new Set<string>(CLINIC_CURRENCIES);
  const result: ClinicCurrency[] = [];
  for (const raw of input) {
    const currency = String(raw ?? '').trim().toUpperCase();
    if (!valid.has(currency)) {
      throw new Error('Monedas no válidas. Use VES, USD o COP');
    }
    if (!result.includes(currency as ClinicCurrency)) {
      result.push(currency as ClinicCurrency);
    }
  }
  if (!result.includes(mainCurrency)) {
    result.push(mainCurrency);
  }
  return result;
}
