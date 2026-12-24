/**
 * Generación del QR de verificación de facturas SENIAT (Task 4.5)
 * Medical-System — Consultorio Médico Especializado (Venezuela)
 *
 * Principio SRP: construye el payload de verificación y lo renderiza como PNG.
 * Sin estado ni acceso a base de datos.
 */

import QRCode from 'qrcode';

export interface InvoiceQrDataInput {
  status?: string;
  invoice_number: string;
  rif_issuer: string;
  customer_name?: string;
  issue_date: Date | string;
  total: number;
  currency: string;
  seniat_authorization_number?: string;
  seniat_control_code?: string;
  seniat_authorized_at?: Date | string;
  qr_data?: string;
}

export interface InvoiceQrOptions {
  /** URL pública de verificación; si se indica, el QR codifica dicha URL con los parámetros de la factura */
  verifyUrl?: string;
}

function toIsoDate(value: Date | string | undefined): string {
  if (!value) return '';
  const parsed = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(parsed.getTime())) return '';
  return parsed.toISOString().slice(0, 10);
}

/**
 * Construye el contenido determinista del QR de verificación.
 * Si la factura ya tiene `qr_data` persistido, se reutiliza tal cual.
 */
export function buildInvoiceQrData(
  invoice: InvoiceQrDataInput,
  options: InvoiceQrOptions = {}
): string {
  const stored = (invoice.qr_data || '').trim();
  if (stored) return stored;

  const number = (invoice.invoice_number || '').trim();
  const rif = (invoice.rif_issuer || '').trim();
  const authorization = (invoice.seniat_authorization_number || '').trim();
  const controlCode = (invoice.seniat_control_code || '').trim();

  if (authorization && controlCode && options.verifyUrl) {
    try {
      const url = new URL(options.verifyUrl);
      url.searchParams.set('numero', number);
      url.searchParams.set('rif', rif);
      url.searchParams.set('autorizacion', authorization);
      url.searchParams.set('codigo_control', controlCode);
      return url.toString();
    } catch {
      // Si la URL configurada es inválida se degrada al payload estructurado.
    }
  }

  const fields = [
    'SENIAT-FE',
    `RIF=${rif}`,
    `NUMERO=${number}`,
    `FECHA=${toIsoDate(invoice.issue_date)}`,
    `TOTAL=${Number.isFinite(invoice.total) ? invoice.total.toFixed(2) : '0.00'}`,
    `MONEDA=${invoice.currency}`,
  ];

  if (authorization && controlCode) {
    fields.push(`AUTORIZACION=${authorization}`);
    fields.push(`CODIGO_CONTROL=${controlCode}`);
    const authorizedDate = toIsoDate(invoice.seniat_authorized_at);
    if (authorizedDate) fields.push(`AUTORIZADA_EL=${authorizedDate}`);
  } else {
    fields.push('ESTATUS=SIN_AUTORIZACION');
  }

  return fields.join('|');
}

/** Renderiza el payload como imagen PNG lista para incrustar en el PDF. */
export async function generateInvoiceQrPng(data: string): Promise<Buffer> {
  if (!data || !data.trim()) {
    throw new Error('Los datos de verificación QR son requeridos');
  }
  return QRCode.toBuffer(data, {
    type: 'png',
    errorCorrectionLevel: 'M',
    margin: 1,
    width: 120,
  });
}
