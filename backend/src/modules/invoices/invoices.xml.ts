/**
 * Construcción de XML de factura electrónica venezolana (Referencial SENIAT)
 * Medical-System — Consultorio Médico Especializado (Venezuela)
 *
 * Principio SRP: transforma una factura ya cargada en un documento XML.
 * No accede a la base de datos ni conoce HTTP. Es una función pura.
 */

import type { Invoice, InvoiceItem } from './invoices.types';

export interface InvoiceXmlIssuerInfo {
  name?: string;
  rif?: string;
  address?: string;
  phone?: string;
  establishment_code?: string | null;
  point_of_sale?: string | null;
}

export interface InvoiceXmlOptions {
  establishmentCode?: string;
  pointOfSale?: string;
}

const XML_DECLARATION = '<?xml version="1.0" encoding="UTF-8"?>';
const VENEZUELA_TZ = 'America/Caracas';
const VENEZUELA_OFFSET = '-04:00';

const XML_ESCAPES: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&apos;',
};

/** Elimina caracteres no permitidos en XML 1.0 */
function stripInvalidXmlChars(value: string): string {
  let out = '';
  for (const ch of value) {
    const code = ch.codePointAt(0) ?? 0;
    const valid = code === 0x9 || code === 0xa || code === 0xd
      || (code >= 0x20 && code <= 0xd7ff)
      || (code >= 0xe000 && code <= 0xfffd)
      || (code >= 0x10000 && code <= 0x10ffff);
    if (valid) out += ch;
  }
  return out;
}

/** Elimina caracteres no permitidos en XML 1.0 y escapa entidades. */
export function escapeXml(value: string): string {
  return stripInvalidXmlChars(String(value)).replace(/[&<>"']/g, (ch) => XML_ESCAPES[ch]);
}

function assertNonNegative(value: unknown, label: string): number {
  const num = Number(value);
  if (!Number.isFinite(num) || num < 0) {
    throw new Error(`${label} inválido`);
  }
  return num;
}

function decimal(value: number, places = 2): string {
  return value.toFixed(places);
}

/** Formatea una fecha en hora local de Venezuela (UTC-4). */
function formatVenezuelanDate(date: Date | string): string {
  const parsed = date instanceof Date ? date : new Date(date);
  if (Number.isNaN(parsed.getTime())) {
    throw new Error('Fecha de emisión inválida');
  }
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: VENEZUELA_TZ,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(parsed);
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? '00';
  return `${get('year')}-${get('month')}-${get('day')}T${get('hour')}:${get('minute')}:${get('second')}${VENEZUELA_OFFSET}`;
}

function parseInvoiceNumber(invoiceNumber: string): { serie: string; numero: string } {
  const match = /^([A-Za-z0-9]+)-(\d+)$/.exec(invoiceNumber.trim());
  if (match) {
    return { serie: match[1], numero: match[2].padStart(8, '0') };
  }
  const digits = invoiceNumber.replace(/\D/g, '');
  return { serie: 'A', numero: (digits || '0').padStart(8, '0') };
}

function element(tag: string, value: string | number | null | undefined, indent = '    '): string[] {
  if (value === undefined || value === null || String(value).trim() === '') return [];
  return [`${indent}<${tag}>${escapeXml(String(value))}</${tag}>`];
}

function itemNode(item: InvoiceItem, index: number): string[] {
  const quantity = assertNonNegative(item.quantity, `Cantidad del ítem ${index + 1}`);
  const unitPrice = assertNonNegative(item.unit_price, `Precio unitario del ítem ${index + 1}`);
  const amount = assertNonNegative(item.line_total, `Monto del ítem ${index + 1}`);
  const vat = assertNonNegative(item.tax_amount, `IVA del ítem ${index + 1}`);

  return [
    '    <Item>',
    ...element('Descripcion', item.description, '      '),
    ...element('Cantidad', decimal(quantity), '      '),
    ...element('PrecioUnitario', decimal(unitPrice), '      '),
    ...element('Monto', decimal(amount), '      '),
    ...element('IVA', decimal(vat), '      '),
    '    </Item>',
  ];
}

/**
 * Construye el XML referencial de factura electrónica para el SENIAT.
 * Lanza Error con mensaje descriptivo si faltan datos obligatorios o son inválidos.
 */
export function buildInvoiceXml(
  invoice: Invoice,
  issuer?: InvoiceXmlIssuerInfo,
  options: InvoiceXmlOptions = {}
): string {
  if (!invoice) {
    throw new Error('Factura requerida para generar el XML');
  }
  const invoiceNumber = (invoice.invoice_number || '').trim();
  if (!invoiceNumber) {
    throw new Error('El número de factura es requerido');
  }
  const issuerRif = (issuer?.rif || invoice.rif_issuer || '').trim();
  if (!issuerRif) {
    throw new Error('El RIF del emisor es requerido');
  }
  if (!(invoice.customer_name || '').trim()) {
    throw new Error('El nombre del cliente es requerido');
  }
  if (!Array.isArray(invoice.items) || invoice.items.length === 0) {
    throw new Error('La factura debe tener al menos un ítem');
  }

  const subtotal = assertNonNegative(invoice.subtotal, 'Subtotal');
  const taxAmount = assertNonNegative(invoice.tax_amount, 'Monto de IVA');
  const retention = assertNonNegative(invoice.retention_amount, 'Retención ISLR');
  const total = assertNonNegative(invoice.total, 'Total');
  const taxRate = assertNonNegative(invoice.tax_rate, 'Tasa de IVA');
  const exchangeRate = invoice.exchange_rate !== undefined && invoice.exchange_rate !== null
    ? assertNonNegative(invoice.exchange_rate, 'Tipo de cambio')
    : undefined;

  const { serie, numero } = parseInvoiceNumber(invoiceNumber);
  const establishment = issuer?.establishment_code ?? options.establishmentCode;
  const pointOfSale = issuer?.point_of_sale ?? options.pointOfSale;

  const lines: string[] = [XML_DECLARATION, '<FacturaElectronica>', '  <Emisor>'];
  lines.push(...element('RIF', issuerRif));
  lines.push(...element('RazonSocial', issuer?.name));
  lines.push(...element('Direccion', issuer?.address));
  lines.push(...element('Telefono', issuer?.phone));
  lines.push(...element('Establecimiento', establishment));
  lines.push(...element('PuntoVenta', pointOfSale));
  lines.push('  </Emisor>', '  <Receptor>');
  lines.push(...element('RIFoCedula', invoice.rif_customer));
  lines.push(...element('Nombre', invoice.customer_name));
  lines.push(...element('Direccion', invoice.customer_address));
  lines.push('  </Receptor>', '  <Factura>');
  lines.push(...element('Serie', serie));
  lines.push(...element('Numero', numero));
  lines.push(...element('Fecha', formatVenezuelanDate(invoice.issue_date)));
  lines.push(...element('Moneda', invoice.currency || 'VES'));
  lines.push(...element('TasaIVA', decimal(taxRate)));
  if (exchangeRate !== undefined) {
    lines.push(...element('TipoCambio', decimal(exchangeRate, 4)));
  }
  lines.push('  </Factura>', '  <Items>');
  invoice.items.forEach((item, idx) => lines.push(...itemNode(item, idx)));
  lines.push('  </Items>', '  <Totales>');
  lines.push(...element('Subtotal', decimal(subtotal)));
  lines.push(...element('IVA', decimal(taxAmount)));
  if (retention > 0) {
    lines.push(...element('RetencionISLR', decimal(retention)));
  }
  lines.push(...element('Total', decimal(total)));
  lines.push('  </Totales>');

  if (invoice.seniat_authorization_number || invoice.seniat_control_code || invoice.seniat_authorized_at) {
    lines.push('  <AutorizacionSENIAT>');
    lines.push(...element('NumeroAutorizacion', invoice.seniat_authorization_number));
    lines.push(...element('CodigoControl', invoice.seniat_control_code));
    if (invoice.seniat_authorized_at) {
      lines.push(...element('FechaAutorizacion', formatVenezuelanDate(invoice.seniat_authorized_at)));
    }
    lines.push('  </AutorizacionSENIAT>');
  }

  lines.push('</FacturaElectronica>');
  return `${lines.join('\n')}\n`;
}
