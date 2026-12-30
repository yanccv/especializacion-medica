/**
 * Generación de PDF de facturas
 * Medical-System — Consultorio Médico Especializado (Venezuela)
 *
 * Principio SRP: renderiza un documento PDF a partir de una factura ya
 * cargada. No accede a la base de datos ni conoce HTTP.
 */

import PDFDocument from 'pdfkit';
import type { Invoice, PaymentMethod } from './invoices.types';
import { buildInvoiceQrData, generateInvoiceQrPng } from './invoice-qr';
import type { InvoiceDisplayAmount } from './invoice-currency-conversion';

/**
 * Datos del consultorio emisor que se muestran en el encabezado.
 */
export interface InvoiceIssuerInfo {
  name?: string;
  rif?: string;
  address?: string;
  phone?: string;
  email?: string;
}

const STATUS_LABELS: Record<Invoice['status'], string> = {
  draft: 'BORRADOR',
  sent_to_seniat: 'ENVIADA AL SENIAT',
  authorized: 'AUTORIZADA',
  partial: 'PAGO PARCIAL',
  annulled: 'ANULADA',
  paid: 'PAGADA',
};

const PAYMENT_LABELS: Record<PaymentMethod, string> = {
  cash: 'Efectivo',
  transfer: 'Transferencia',
  mobile_payment: 'Pago Móvil',
  pos: 'Punto de venta',
  usd_cash: 'Efectivo USD',
};

const MARGIN = 50;

/**
 * Formatea un monto con separador de miles venezolano (1.234,56).
 */
function formatNumber(value: number): string {
  const safe = Number.isFinite(value) ? value : 0;
  const [integer, decimals] = Math.abs(safe).toFixed(2).split('.');
  const grouped = integer.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return `${safe < 0 ? '-' : ''}${grouped},${decimals}`;
}

/**
 * Formatea un monto con su moneda (VES 1.234,56).
 */
function formatAmount(value: number, currency: string): string {
  return `${currency} ${formatNumber(value)}`;
}

/** Formatea una tasa de cambio con 4 decimales (ej. 0,0222). */
function formatRate(value: number): string {
  const fixed = Math.abs(value).toFixed(4).replace('.', ',');
  return value < 0 ? `-${fixed}` : fixed;
}

/**
 * Formatea una fecha como dd/mm/aaaa.
 */
function formatDate(date: Date | string | undefined): string {
  if (!date) {
    return '-';
  }
  const parsed = date instanceof Date ? date : new Date(date);
  if (Number.isNaN(parsed.getTime())) {
    return '-';
  }
  const day = String(parsed.getUTCDate()).padStart(2, '0');
  const month = String(parsed.getUTCMonth() + 1).padStart(2, '0');
  return `${day}/${month}/${parsed.getUTCFullYear()}`;
}

function drawTableHeader(
  doc: PDFKit.PDFDocument,
  y: number,
  left: number,
  width: number
): number {
  doc.rect(left, y, width, 20).fill('#1f2937');

  doc
    .fillColor('#ffffff')
    .font('Helvetica-Bold')
    .fontSize(8)
    .text('DESCRIPCIÓN', left + 6, y + 6, { width: 235 })
    .text('CANT.', left + 250, y + 6, { width: 40, align: 'right' })
    .text('P. UNIT', left + 295, y + 6, { width: 80, align: 'right' })
    .text('IVA', left + 380, y + 6, { width: 40, align: 'right' })
    .text('TOTAL', left + 425, y + 6, { width: 50, align: 'right' });

  return y + 20;
}

/**
 * Dibuja el contenido de la factura sobre el documento PDFKit.
 */
function drawInvoice(
  doc: PDFKit.PDFDocument,
  invoice: Invoice,
  issuer: InvoiceIssuerInfo,
  qrPng?: Buffer,
  displayAmounts: InvoiceDisplayAmount[] = []
): void {
  const left = MARGIN;
  const right = doc.page.width - MARGIN;
  const width = right - left;

  // ------------------------------------------------------------------
  // Encabezado: emisor (izquierda) y datos de la factura (derecha)
  // ------------------------------------------------------------------
  doc
    .font('Helvetica-Bold')
    .fontSize(16)
    .fillColor('#111111')
    .text(issuer.name || 'Medical-System', left, MARGIN, { width: width * 0.6 });

  doc.font('Helvetica').fontSize(9).fillColor('#444444');
  doc.text(`RIF: ${issuer.rif || invoice.rif_issuer}`, left, MARGIN + 22);
  if (issuer.address) {
    doc.text(issuer.address, left, MARGIN + 35, { width: width * 0.58 });
  }
  const contact = [issuer.phone, issuer.email].filter(Boolean).join(' · ');
  if (contact) {
    doc.text(contact, left, doc.y + 2, { width: width * 0.58 });
  }

  doc
    .font('Helvetica-Bold')
    .fontSize(20)
    .fillColor('#111111')
    .text('FACTURA', left + width * 0.62, MARGIN, {
      width: width * 0.38,
      align: 'right',
    });
  doc
    .fontSize(11)
    .text(invoice.invoice_number, left + width * 0.62, MARGIN + 26, {
      width: width * 0.38,
      align: 'right',
    });
  doc
    .font('Helvetica')
    .fontSize(9)
    .fillColor('#444444')
    .text(STATUS_LABELS[invoice.status], left + width * 0.62, MARGIN + 42, {
      width: width * 0.38,
      align: 'right',
    });

  const headerBottom = MARGIN + 80;
  doc
    .moveTo(left, headerBottom)
    .lineTo(right, headerBottom)
    .lineWidth(0.8)
    .strokeColor('#cccccc')
    .stroke();

  // ------------------------------------------------------------------
  // Cliente y datos de emisión
  // ------------------------------------------------------------------
  const blockY = headerBottom + 14;
  doc
    .font('Helvetica-Bold')
    .fontSize(8)
    .fillColor('#6b7280')
    .text('CLIENTE', left, blockY);
  doc
    .font('Helvetica-Bold')
    .fontSize(10)
    .fillColor('#111111')
    .text(invoice.customer_name, left, blockY + 12, { width: width * 0.52 });

  doc.font('Helvetica').fontSize(9).fillColor('#444444');
  if (invoice.rif_customer) {
    doc.text(`RIF/Cédula: ${invoice.rif_customer}`, left, doc.y + 1, {
      width: width * 0.52,
    });
  }
  if (invoice.customer_address) {
    doc.text(invoice.customer_address, left, doc.y + 1, {
      width: width * 0.52,
    });
  }

  doc
    .font('Helvetica')
    .fontSize(9)
    .fillColor('#444444')
    .text(`Fecha de emisión: ${formatDate(invoice.issue_date)}`, left + width * 0.55, blockY, {
      width: width * 0.45,
      align: 'right',
    })
    .text(`Moneda: ${invoice.currency}`, left + width * 0.55, blockY + 13, {
      width: width * 0.45,
      align: 'right',
    });
  if (invoice.due_date) {
    doc.text(`Vencimiento: ${formatDate(invoice.due_date)}`, left + width * 0.55, blockY + 26, {
      width: width * 0.45,
      align: 'right',
    });
  }

  // ------------------------------------------------------------------
  // Tabla de ítems
  // ------------------------------------------------------------------
  let rowY = drawTableHeader(doc, Math.max(doc.y, blockY + 60) + 12, left, width);

  doc.font('Helvetica').fontSize(8.5).fillColor('#111111');
  for (const item of invoice.items) {
    const descriptionHeight = doc.heightOfString(item.description, { width: 235 });
    const rowHeight = Math.max(18, descriptionHeight + 8);

    if (rowY + rowHeight > doc.page.height - 170) {
      doc.addPage();
      rowY = drawTableHeader(doc, MARGIN, left, width);
      doc.font('Helvetica').fontSize(8.5).fillColor('#111111');
    }

    doc
      .text(item.description, left + 6, rowY + 4, { width: 235 })
      .text(formatNumber(item.quantity), left + 250, rowY + 4, {
        width: 40,
        align: 'right',
      })
      .text(formatNumber(item.unit_price), left + 295, rowY + 4, {
        width: 80,
        align: 'right',
      })
      .text(`${formatNumber(item.tax_rate)}%`, left + 380, rowY + 4, {
        width: 40,
        align: 'right',
      })
      .text(formatNumber(item.line_total), left + 425, rowY + 4, {
        width: 50,
        align: 'right',
      });

    rowY += rowHeight;
    doc
      .moveTo(left, rowY)
      .lineTo(right, rowY)
      .lineWidth(0.5)
      .strokeColor('#e5e7eb')
      .stroke();
  }

  // ------------------------------------------------------------------
  // Resumen (subtotal, IVA, retención, total)
  // ------------------------------------------------------------------
  const summaryWidth = width * 0.42;
  const summaryX = right - summaryWidth;
  let summaryY = rowY + 12;

  const drawSummaryRow = (label: string, value: string, bold = false): void => {
    doc
      .font(bold ? 'Helvetica-Bold' : 'Helvetica')
      .fontSize(bold ? 11 : 9)
      .fillColor(bold ? '#111111' : '#444444')
      .text(label, summaryX, summaryY, { width: summaryWidth * 0.5 })
      .text(value, summaryX + summaryWidth * 0.5, summaryY, {
        width: summaryWidth * 0.5,
        align: 'right',
      });
    summaryY += bold ? 18 : 14;
  };

  drawSummaryRow('Subtotal', formatAmount(invoice.subtotal, invoice.currency));
  drawSummaryRow(
    `IVA (${formatNumber(invoice.tax_rate)}%)`,
    formatAmount(invoice.tax_amount, invoice.currency)
  );
  if (invoice.retention_amount > 0) {
    drawSummaryRow(
      'Retención ISLR',
      `- ${formatAmount(invoice.retention_amount, invoice.currency)}`
    );
  }

  doc
    .moveTo(summaryX, summaryY)
    .lineTo(right, summaryY)
    .lineWidth(0.8)
    .strokeColor('#cccccc')
    .stroke();
  summaryY += 6;

  drawSummaryRow('TOTAL', formatAmount(invoice.total, invoice.currency), true);

  // Equivalencias en las monedas configuradas para la factura física
  const secondaryAmounts = displayAmounts.filter(
    (item) => item.currency !== invoice.currency
  );
  if (secondaryAmounts.length > 0) {
    summaryY += 4;
    doc
      .font('Helvetica-Bold')
      .fontSize(7.5)
      .fillColor('#6b7280')
      .text('TOTAL EN OTRAS MONEDAS', summaryX, summaryY, { width: summaryWidth, align: 'right' });
    summaryY += 12;
    for (const entry of secondaryAmounts) {
      const caption = entry.amount === null || entry.rate === null
        ? `${entry.currency}: tasa no configurada`
        : `${formatAmount(entry.amount, entry.currency)} (1 ${invoice.currency} = ${formatRate(entry.rate)} ${entry.currency})`;
      doc
        .font('Helvetica')
        .fontSize(8)
        .fillColor(entry.amount === null ? '#9ca3af' : '#334155')
        .text(caption, summaryX, summaryY, { width: summaryWidth, align: 'right' });
      summaryY += 12;
    }
  }

  // ------------------------------------------------------------------
  // Pie: autorización SENIAT con código de control y QR, pago y nota final
  // ------------------------------------------------------------------
  let footerY = Math.max(summaryY + 16, doc.y + 10);
  const boxHeight = qrPng ? 88 : 0;
  if (footerY + boxHeight > doc.page.height - 70) {
    doc.addPage();
    footerY = MARGIN;
  }

  doc
    .moveTo(left, footerY)
    .lineTo(right, footerY)
    .lineWidth(0.5)
    .strokeColor('#cccccc')
    .stroke();

  const paymentLine = invoice.payment_method
    ? `Método de pago: ${PAYMENT_LABELS[invoice.payment_method]}`
    : undefined;

  if (qrPng) {
    const boxY = footerY + 10;
    doc
      .rect(left, boxY, width, boxHeight)
      .fillAndStroke('#f8fafc', '#cbd5e1');

    const textWidth = width - 115;
    doc
      .font('Helvetica-Bold')
      .fontSize(9)
      .fillColor('#0f172a')
      .text('AUTORIZACIÓN SENIAT', left + 10, boxY + 8, { width: textWidth });
    doc
      .font('Helvetica')
      .fontSize(8)
      .fillColor('#334155')
      .text(`N° autorización: ${invoice.seniat_authorization_number || '-'}`, left + 10, boxY + 24, { width: textWidth })
      .text(`Código de control: ${invoice.seniat_control_code || '-'}`, left + 10, boxY + 38, { width: textWidth })
      .text(`Autorizada el: ${formatDate(invoice.seniat_authorized_at)}`, left + 10, boxY + 52, { width: textWidth });

    doc.image(qrPng, right - 88, boxY + 6, { width: 72 });
    doc
      .font('Helvetica')
      .fontSize(6.5)
      .fillColor('#64748b')
      .text('QR de verificación', right - 98, boxY + 78, { width: 92, align: 'center' });

    if (paymentLine) {
      doc
        .font('Helvetica')
        .fontSize(8)
        .fillColor('#444444')
        .text(paymentLine, left, boxY + boxHeight + 8, { width });
    }
  } else {
    const footerLines: string[] = [];
    if (paymentLine) footerLines.push(paymentLine);
    if (invoice.seniat_authorization_number) {
      footerLines.push(`N° autorización SENIAT: ${invoice.seniat_authorization_number}`);
    }
    if (invoice.seniat_control_code) {
      footerLines.push(`Código de control: ${invoice.seniat_control_code}`);
    }
    if (invoice.seniat_authorized_at) {
      footerLines.push(`Autorizada el: ${formatDate(invoice.seniat_authorized_at)}`);
    }

    if (footerLines.length > 0) {
      doc
        .font('Helvetica')
        .fontSize(8)
        .fillColor('#444444')
        .text(footerLines.join('\n'), left, footerY + 8, { width });
    }
  }

  doc
    .font('Helvetica')
    .fontSize(7)
    .fillColor('#9ca3af')
    .text('Documento generado por Medical-System', left, doc.page.height - 60, {
      width,
      align: 'center',
    });
}

export interface InvoicePdfOptions {
  /** URL pública de verificación incluida en el QR cuando está configurada */
  verifyUrl?: string;
  /** Montos equivalentes en las monedas configuradas para la factura física */
  displayAmounts?: InvoiceDisplayAmount[];
}

/**
 * Genera el PDF de una factura y lo devuelve como Buffer.
 * Para facturas autorizadas incluye el bloque SENIAT con código de control y QR.
 */
export async function generateInvoicePdf(
  invoice: Invoice,
  issuer: InvoiceIssuerInfo = {},
  options: InvoicePdfOptions = {}
): Promise<Buffer> {
  const hasAuthorization = Boolean(
    invoice.seniat_authorization_number || invoice.seniat_control_code
  );
  const qrPng = hasAuthorization
    ? await generateInvoiceQrPng(buildInvoiceQrData(invoice, { verifyUrl: options.verifyUrl }))
    : undefined;

  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({
      size: 'A4',
      margin: MARGIN,
      compress: false,
      info: {
        Title: `Factura ${invoice.invoice_number}`,
        Author: issuer.name || 'Medical-System',
        Subject: 'Factura de servicios médicos',
      },
    });

    const chunks: Buffer[] = [];
    doc.on('data', (chunk: Buffer) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', (error: Error) => reject(error));

    try {
      drawInvoice(doc, invoice, issuer, qrPng, options.displayAmounts);
      doc.end();
    } catch (error) {
      reject(error);
    }
  });
}
