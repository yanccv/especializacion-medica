/**
 * Implementación del repositorio de facturas
 * Medical-System — Consultorio Médico Especializado (Venezuela)
 * 
 * Principio SRP: Solo maneja acceso a datos de facturas.
 * Principio DIP: Implementa IInvoiceRepository (abstracción).
 * Principio LSP: Puede ser sustituida por cualquier otra implementación.
 */

import { Pool } from 'pg';
import { IInvoiceRepository } from './invoices.repository.interface';
import { calculateInvoiceTaxes, InvoiceTaxCalculation } from './invoices.tax';
import { calculatePaymentStatus, NormalizedPaymentInput } from './invoice-payments';
import {
  Invoice,
  InvoicePayment,
  CreateInvoiceInput,
  UpdateInvoiceInput,
  InvoiceFilters,
  InvoiceListResult,
} from './invoices.types';

export class InvoiceRepository implements IInvoiceRepository {
  constructor(private readonly pool: Pool) {}

  async findById(id: string): Promise<Invoice | null> {
    const query = `
      SELECT i.*, 
             COALESCE(
               jsonb_agg(
                 DISTINCT jsonb_build_object(
                   'id', ii.id,
                   'medical_service_id', ii.medical_service_id,
                   'description', ii.description,
                   'quantity', ii.quantity,
                   'unit_price', ii.unit_price,
                   'line_total', ii.line_total,
                   'tax_rate', ii.tax_rate,
                   'tax_amount', ii.tax_amount
                 )
               ) FILTER (WHERE ii.id IS NOT NULL),
               '[]'::jsonb
             ) as items,
             COALESCE(
               jsonb_agg(
                 DISTINCT jsonb_build_object(
                   'id', itl.id,
                   'tax_type', itl.tax_type,
                   'rate', itl.rate,
                   'base_amount', itl.base_amount,
                   'amount', itl.amount
                 )
               ) FILTER (WHERE itl.id IS NOT NULL),
               '[]'::jsonb
             ) as tax_lines
      FROM invoices i
      LEFT JOIN invoice_items ii ON ii.invoice_id = i.id
      LEFT JOIN invoice_tax_lines itl ON itl.invoice_id = i.id
      WHERE i.id = $1
      GROUP BY i.id
    `;
    const result = await this.pool.query(query, [id]);
    if (result.rows.length === 0) return null;
    return this.attachPayments(this.mapRowToInvoice(result.rows[0]));
  }

  private async attachPayments(invoice: Invoice): Promise<Invoice> {
    const payments = await this.findPayments(invoice.id);
    const paidAmount = payments.reduce(
      (sum, payment) => Math.round((sum + payment.amount_in_invoice_currency + Number.EPSILON) * 100) / 100,
      0
    );
    return {
      ...invoice,
      payments,
      paid_amount: paidAmount,
      balance_due: Math.max(0, Math.round((invoice.total - paidAmount + Number.EPSILON) * 100) / 100),
    };
  }

  async findByNumber(invoice_number: string): Promise<Invoice | null> {
    const query = `
      SELECT i.*,
             COALESCE(
               jsonb_agg(
                 DISTINCT jsonb_build_object(
                   'id', ii.id,
                   'medical_service_id', ii.medical_service_id,
                   'description', ii.description,
                   'quantity', ii.quantity,
                   'unit_price', ii.unit_price,
                   'line_total', ii.line_total,
                   'tax_rate', ii.tax_rate,
                   'tax_amount', ii.tax_amount
                 )
               ) FILTER (WHERE ii.id IS NOT NULL),
               '[]'::jsonb
             ) as items,
             COALESCE(
               jsonb_agg(
                 DISTINCT jsonb_build_object(
                   'id', itl.id,
                   'tax_type', itl.tax_type,
                   'rate', itl.rate,
                   'base_amount', itl.base_amount,
                   'amount', itl.amount
                 )
               ) FILTER (WHERE itl.id IS NOT NULL),
               '[]'::jsonb
             ) as tax_lines
      FROM invoices i
      LEFT JOIN invoice_items ii ON ii.invoice_id = i.id
      LEFT JOIN invoice_tax_lines itl ON itl.invoice_id = i.id
      WHERE i.invoice_number = $1
      GROUP BY i.id
    `;
    const result = await this.pool.query(query, [invoice_number]);
    if (result.rows.length === 0) return null;
    return this.attachPayments(this.mapRowToInvoice(result.rows[0]));
  }

  async create(
    input: CreateInvoiceInput,
    userId: string,
    clinicRif: string,
    calculation?: InvoiceTaxCalculation
  ): Promise<Invoice> {
    const taxes = calculation ?? calculateInvoiceTaxes({
      items: input.items,
      defaultTaxRate: input.tax_rate ?? 16.00,
      retentionRate: input.retention_rate,
      retentionAmount: input.retention_amount,
    });
    const { subtotal, taxRate, taxAmount, retentionAmount, total, itemLines, taxLines } = taxes;

    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');

      // Reserva correlativo de la serie activa (Task 4.1). Si no hay serie,
      // se usa el DEFAULT de la BD (secuencia A-########) para compatibilidad.
      let seriesId: string | null = null;
      let invoiceNumber: string | null = null;
      const userRes = await client.query(
        `SELECT clinic_config_id FROM users WHERE id = $1`,
        [userId]
      );
      const clinicConfigId = userRes.rows[0]?.clinic_config_id ?? null;
      const seriesRes = await client.query(
        `SELECT id, series_code, last_number
           FROM invoice_series
          WHERE is_active = TRUE
            AND ($1::uuid IS NULL OR clinic_config_id = $1::uuid OR clinic_config_id IS NULL)
          ORDER BY (clinic_config_id = $1::uuid) DESC NULLS LAST, created_at ASC
          LIMIT 1
          FOR UPDATE`,
        [clinicConfigId]
      );
      if (seriesRes.rows[0]) {
        // Se considera también el mayor correlativo ya emitido con esta serie
        // para evitar colisiones con facturas creadas antes de la serie o por
        // otra serie activa con el mismo código.
        const next = await client.query(
          `UPDATE invoice_series s
              SET last_number = LEAST(
                    GREATEST(
                      s.last_number + 1,
                      COALESCE((
                        SELECT MAX(NULLIF(regexp_replace(i.invoice_number, '\\D', '', 'g'), '')::BIGINT)
                          FROM invoices i
                         WHERE i.invoice_number LIKE s.series_code || '-%'
                      ), 0) + 1
                    ),
                    2147483647
                  )
            WHERE s.id = $1 AND s.is_active = TRUE
          RETURNING id, series_code, last_number`,
          [seriesRes.rows[0].id]
        );
        seriesId = next.rows[0].id;
        invoiceNumber = `${next.rows[0].series_code}-${String(next.rows[0].last_number).padStart(8, '0')}`;
      }

      // Insertar factura
      const invoiceQuery = `
        INSERT INTO invoices (
          invoice_number, series_id, patient_id, user_id, rif_issuer, rif_customer,
          customer_name, customer_address, due_date,
          subtotal, tax_rate, tax_amount, retention_amount, total,
          currency, payment_method, status
        )
        VALUES (COALESCE($1, ('A-' || lpad(nextval('invoice_number_seq')::text, 8, '0'))), $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17)
        RETURNING id, invoice_number, series_id, appointment_id, consultation_id,
                  patient_id, user_id, rif_issuer, rif_customer, customer_name,
                  customer_address, issue_date, due_date, subtotal, tax_rate,
                  tax_amount, retention_amount, total, currency, exchange_rate,
                  payment_method, status, seniat_authorization_number,
                  seniat_control_code, seniat_authorized_at, pdf_url, xml_url,
                  qr_data, annulled_at, annulled_reason, created_at, updated_at
      `;
      const invoiceValues = [
        invoiceNumber,
        seriesId,
        input.patient_id,
        userId,
        clinicRif,
        input.rif_customer ?? null,
        input.customer_name,
        input.customer_address ?? null,
        input.due_date
          ? new Date(input.due_date).toISOString()
          : null,
        subtotal,
        taxRate,
        taxAmount,
        retentionAmount,
        total,
        input.currency ?? 'VES',
        input.payment_method ?? null,
        'draft',
      ];
      const invoiceResult = await client.query(invoiceQuery, invoiceValues);
      const invoiceRow = invoiceResult.rows[0];
      const invoiceId = invoiceRow.id;

      // Insertar items: para servicios médicos solo se guarda el nombre del catálogo
      if (input.items.length > 0) {
        const serviceIds = [
          ...new Set(input.items.map((i) => i.medical_service_id).filter(Boolean) as string[]),
        ];
        const serviceNames = new Map<string, string>();
        if (serviceIds.length > 0) {
          const svcResult = await client.query(
            'SELECT id, name FROM medical_services WHERE id = ANY($1)',
            [serviceIds]
          );
          for (const row of svcResult.rows) serviceNames.set(row.id, row.name);
        }

        const itemValues = input.items.map((_item, index) => {
          const base = index * 9;
          return `($${base + 1}, $${base + 2}, $${base + 3}, $${base + 4}, $${base + 5}, $${base + 6}, $${base + 7}, $${base + 8}, $${base + 9})`;
        }).join(', ');

        const flatValues = input.items.flatMap((item, index) => [
          invoiceId,
          item.medical_service_id ?? null,
          item.medical_service_id
            ? serviceNames.get(item.medical_service_id) ?? item.description ?? ''
            : item.description,
          item.quantity,
          item.unit_price,
          itemLines[index]?.lineTotal ?? parseFloat((item.quantity * item.unit_price).toFixed(2)),
          itemLines[index]?.taxRate ?? item.tax_rate ?? taxRate,
          itemLines[index]?.taxAmount ?? parseFloat((item.quantity * item.unit_price * (item.tax_rate ?? taxRate) / 100).toFixed(2)),
          new Date().toISOString(),
        ]);

        await client.query(
          `
            INSERT INTO invoice_items (
              invoice_id, medical_service_id, description, quantity, unit_price, line_total,
              tax_rate, tax_amount, created_at
            )
            VALUES ${itemValues}
          `,
          flatValues
        );
      }

      // Insertar líneas de impuestos (IVA y, cuando aplica, retención ISLR)
      for (const line of taxLines) {
        await client.query(
          `
            INSERT INTO invoice_tax_lines (
              invoice_id, tax_type, rate, base_amount, amount, created_at
            )
            VALUES ($1, $2, $3, $4, $5, $6)
          `,
          [invoiceId, line.tax_type, line.rate, line.base_amount, line.amount, new Date().toISOString()]
        );
      }

      await client.query('COMMIT');

      // Retornar la factura completa con items y tax_lines
      return (await this.findById(invoiceId))!;
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }

  async update(
    id: string,
    input: UpdateInvoiceInput
  ): Promise<Invoice | null> {
    const fields: string[] = [];
    const values: any[] = [];
    let paramIndex = 1;

    if (input.rif_customer !== undefined) {
      fields.push(`rif_customer = $${paramIndex++}`);
      values.push(input.rif_customer);
    }
    if (input.customer_name !== undefined) {
      fields.push(`customer_name = $${paramIndex++}`);
      values.push(input.customer_name);
    }
    if (input.customer_address !== undefined) {
      fields.push(`customer_address = $${paramIndex++}`);
      values.push(input.customer_address);
    }
    if (input.due_date !== undefined) {
      fields.push(`due_date = $${paramIndex++}`);
      values.push(
        input.due_date instanceof Date
          ? input.due_date.toISOString()
          : input.due_date
      );
    }
    if (input.payment_method !== undefined) {
      fields.push(`payment_method = $${paramIndex++}`);
      values.push(input.payment_method);
    }
    if (input.status !== undefined) {
      fields.push(`status = $${paramIndex++}`);
      values.push(input.status);
    }
    if (input.annulled_reason !== undefined) {
      fields.push(`annulled_reason = $${paramIndex++}`);
      values.push(input.annulled_reason);
    }

    if (fields.length === 0) {
      return this.findById(id);
    }

    fields.push(`updated_at = NOW()`);
    values.push(id);

    const query = `
      UPDATE invoices
      SET ${fields.join(', ')}
      WHERE id = $${paramIndex}
      RETURNING id, invoice_number, series_id, appointment_id, consultation_id,
                patient_id, user_id, rif_issuer, rif_customer, customer_name,
                customer_address, issue_date, due_date, subtotal, tax_rate,
                tax_amount, retention_amount, total, currency, exchange_rate,
                payment_method, status, seniat_authorization_number,
                seniat_control_code, seniat_authorized_at, pdf_url, xml_url,
                qr_data, annulled_at, annulled_reason, created_at, updated_at
    `;

    const result = await this.pool.query(query, values);
    if (result.rows.length === 0) return null;
    return this.mapRowToInvoice(result.rows[0]);
  }

  async annul(id: string, reason: string): Promise<boolean> {
    const query = `
      UPDATE invoices
      SET status = 'annulled', annulled_at = NOW(), annulled_reason = $2, updated_at = NOW()
      WHERE id = $1 AND status != 'annulled'
      RETURNING id
    `;
    const result = await this.pool.query(query, [id, reason]);
    return result.rows.length > 0;
  }

  async list(filters: InvoiceFilters): Promise<InvoiceListResult> {
    const conditions: string[] = [];
    const values: any[] = [];
    let paramIndex = 1;

    if (filters.patient_id) {
      conditions.push(`patient_id = $${paramIndex++}`);
      values.push(filters.patient_id);
    }
    if (filters.user_id) {
      conditions.push(`user_id = $${paramIndex++}`);
      values.push(filters.user_id);
    }
    if (filters.status) {
      conditions.push(`status = $${paramIndex++}`);
      values.push(filters.status);
    }
    if (filters.currency) {
      conditions.push(`currency = $${paramIndex++}`);
      values.push(filters.currency);
    }
    if (filters.date_from) {
      conditions.push(`issue_date >= $${paramIndex++}`);
      values.push(
        filters.date_from instanceof Date
          ? filters.date_from.toISOString()
          : filters.date_from
      );
    }
    if (filters.date_to) {
      conditions.push(`issue_date <= $${paramIndex++}`);
      values.push(
        filters.date_to instanceof Date
          ? filters.date_to.toISOString()
          : filters.date_to
      );
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    const limit = filters.limit ?? 50;
    const offset = filters.offset ?? 0;

    const countQuery = `
      SELECT COUNT(*)::int AS total
      FROM invoices
      ${whereClause}
    `;
    const countResult = await this.pool.query(countQuery, values);
    const total = countResult.rows[0].total;

    const listQuery = `
      SELECT id, invoice_number, series_id, appointment_id, consultation_id,
             patient_id, user_id, rif_issuer, rif_customer, customer_name,
             customer_address, issue_date, due_date, subtotal, tax_rate,
             tax_amount, retention_amount, total, currency, exchange_rate,
             payment_method, status, seniat_authorization_number,
             seniat_control_code, seniat_authorized_at, pdf_url, xml_url,
             qr_data, annulled_at, annulled_reason, created_at, updated_at
      FROM invoices
      ${whereClause}
      ORDER BY issue_date DESC
      LIMIT $${paramIndex++} OFFSET $${paramIndex++}
    `;
    const listValues = [...values, limit, offset];
    const listResult = await this.pool.query(listQuery, listValues);

    // Cargar items y tax_lines para cada factura
    const invoicesWithItems = await Promise.all(
      listResult.rows.map(async (row) => {
        const fullInvoice = await this.findById(row.id);
        return fullInvoice;
      })
    );

    return {
      invoices: invoicesWithItems.filter((inv): inv is Invoice => inv !== null),
      total,
      limit,
      offset,
    };
  }

  async updateSeniatAuthorization(
    id: string,
    authorizationNumber: string,
    controlCode: string,
    authorizedAt: Date,
    qrData?: string
  ): Promise<void> {
    const query = `
      UPDATE invoices
      SET seniat_authorization_number = $2,
          seniat_control_code = $3,
          seniat_authorized_at = $4,
          qr_data = $5,
          status = 'authorized',
          updated_at = NOW()
      WHERE id = $1
    `;
    await this.pool.query(query, [
      id,
      authorizationNumber,
      controlCode,
      authorizedAt.toISOString(),
      qrData ?? null,
    ]);
  }

  async findPayments(invoiceId: string): Promise<InvoicePayment[]> {
    const query = `
      SELECT id, invoice_id, amount, currency, method, exchange_rate,
             amount_in_invoice_currency, reference, notes, paid_at, created_at
      FROM payments
      WHERE invoice_id = $1
      ORDER BY paid_at DESC, created_at DESC
    `;
    const result = await this.pool.query(query, [invoiceId]);
    return result.rows.map((row) => ({
      id: row.id,
      invoice_id: row.invoice_id,
      amount: parseFloat(row.amount),
      currency: row.currency,
      method: row.method,
      exchange_rate: parseFloat(row.exchange_rate),
      amount_in_invoice_currency: parseFloat(row.amount_in_invoice_currency),
      reference: row.reference ?? undefined,
      notes: row.notes ?? undefined,
      paid_at: new Date(row.paid_at),
      created_at: new Date(row.created_at),
    }));
  }

  /**
   * Inserta un pago y actualiza el estado de la factura de forma transaccional.
   * Bloquea la fila de la factura (FOR UPDATE) para evitar sobrepagos concurrentes.
   */
  async recordPayment(
    invoiceId: string,
    payment: NormalizedPaymentInput
  ): Promise<{ payment: InvoicePayment; invoice: Invoice } | null> {
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');

      const invoiceResult = await client.query(
        'SELECT id, total, currency FROM invoices WHERE id = $1 FOR UPDATE',
        [invoiceId]
      );
      if (invoiceResult.rows.length === 0) {
        await client.query('ROLLBACK');
        return null;
      }

      const invoiceRow = invoiceResult.rows[0];
      const paidResult = await client.query(
        'SELECT COALESCE(SUM(amount_in_invoice_currency), 0) AS paid FROM payments WHERE invoice_id = $1',
        [invoiceId]
      );
      const currentPaid = parseFloat(paidResult.rows[0].paid);
      const total = parseFloat(invoiceRow.total);
      const newPaid = Math.round((currentPaid + payment.amount_in_invoice_currency + Number.EPSILON) * 100) / 100;

      if (newPaid > total + 0.01) {
        await client.query('ROLLBACK');
        throw new Error('El monto del pago excede el saldo pendiente de la factura');
      }

      const insertResult = await client.query(
        `
          INSERT INTO payments (
            invoice_id, amount, currency, method, exchange_rate,
            amount_in_invoice_currency, reference, notes, paid_at
          )
          VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
          RETURNING id, invoice_id, amount, currency, method, exchange_rate,
                    amount_in_invoice_currency, reference, notes, paid_at, created_at
        `,
        [
          invoiceId,
          payment.amount,
          payment.currency,
          payment.method,
          payment.exchange_rate,
          payment.amount_in_invoice_currency,
          payment.reference ?? null,
          payment.notes ?? null,
          payment.paid_at ? payment.paid_at.toISOString() : new Date().toISOString(),
        ]
      );

      const status = calculatePaymentStatus(total, newPaid);
      await client.query(
        `UPDATE invoices SET status = $2, payment_method = $3, updated_at = NOW() WHERE id = $1`,
        [invoiceId, status, payment.method]
      );

      await client.query('COMMIT');

      const row = insertResult.rows[0];
      const savedPayment: InvoicePayment = {
        id: row.id,
        invoice_id: row.invoice_id,
        amount: parseFloat(row.amount),
        currency: row.currency,
        method: row.method,
        exchange_rate: parseFloat(row.exchange_rate),
        amount_in_invoice_currency: parseFloat(row.amount_in_invoice_currency),
        reference: row.reference ?? undefined,
        notes: row.notes ?? undefined,
        paid_at: new Date(row.paid_at),
        created_at: new Date(row.created_at),
      };

      const invoice = await this.findById(invoiceId);
      if (!invoice) return null;
      return { payment: savedPayment, invoice };
    } catch (error) {
      await client.query('ROLLBACK').catch(() => {});
      throw error;
    } finally {
      client.release();
    }
  }

  private mapRowToInvoice(row: any): Invoice {
    return {
      id: row.id,
      invoice_number: row.invoice_number,
      series_id: row.series_id,
      appointment_id: row.appointment_id,
      consultation_id: row.consultation_id,
      patient_id: row.patient_id,
      user_id: row.user_id,
      rif_issuer: row.rif_issuer,
      rif_customer: row.rif_customer,
      customer_name: row.customer_name,
      customer_address: row.customer_address,
      issue_date: new Date(row.issue_date),
      due_date: row.due_date ? new Date(row.due_date) : undefined,
      subtotal: parseFloat(row.subtotal),
      tax_rate: parseFloat(row.tax_rate),
      tax_amount: parseFloat(row.tax_amount),
      retention_amount: parseFloat(row.retention_amount),
      total: parseFloat(row.total),
      currency: row.currency,
      exchange_rate: row.exchange_rate ? parseFloat(row.exchange_rate) : undefined,
      payment_method: row.payment_method,
      status: row.status,
      seniat_authorization_number: row.seniat_authorization_number,
      seniat_control_code: row.seniat_control_code,
      seniat_authorized_at: row.seniat_authorized_at
        ? new Date(row.seniat_authorized_at)
        : undefined,
      pdf_url: row.pdf_url,
      xml_url: row.xml_url,
      qr_data: row.qr_data,
      annulled_at: row.annulled_at ? new Date(row.annulled_at) : undefined,
      annulled_reason: row.annulled_reason,
      items: Array.isArray(row.items)
        ? row.items.map((item: any) => ({
            id: item.id,
            invoice_id: row.id,
            medical_service_id: item.medical_service_id ?? null,
            description: item.description,
            quantity: parseFloat(item.quantity),
            unit_price: parseFloat(item.unit_price),
            line_total: parseFloat(item.line_total),
            tax_rate: parseFloat(item.tax_rate),
            tax_amount: parseFloat(item.tax_amount),
            created_at: item.created_at ? new Date(item.created_at) : new Date(row.created_at),
          }))
        : [],
      tax_lines: Array.isArray(row.tax_lines)
        ? row.tax_lines.map((tl: any) => ({
            id: tl.id,
            invoice_id: tl.invoice_id,
            tax_type: tl.tax_type,
            rate: parseFloat(tl.rate),
            base_amount: parseFloat(tl.base_amount),
            amount: parseFloat(tl.amount),
            created_at: new Date(tl.created_at),
          }))
        : [],
      created_at: new Date(row.created_at),
      updated_at: new Date(row.updated_at),
    };
  }
}