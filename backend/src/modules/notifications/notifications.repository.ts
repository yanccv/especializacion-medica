/**
 * Implementación del repositorio de notificaciones
 * Medical-System — Consultorio Médico Especializado (Venezuela)
 * 
 * Principio SRP: Solo maneja acceso a datos de notificaciones.
 * Principio DIP: Implementa INotificationRepository (abstracción).
 * Principio LSP: Puede ser sustituida por cualquier otra implementación.
 */

import { Pool } from 'pg';
import { INotificationRepository } from './notifications.repository.interface';
import {
  NotificationTemplate,
  CreateNotificationTemplateInput,
  NotificationLog,
  CreateNotificationLogInput,
  NotificationFilters,
  NotificationListResult,
} from './notifications.types';

export class NotificationRepository implements INotificationRepository {
  constructor(private readonly pool: Pool) {}

  // ============================================================================
  // Templates
  // ============================================================================

  async createTemplate(
    input: CreateNotificationTemplateInput
  ): Promise<NotificationTemplate> {
    const query = `
      INSERT INTO notification_templates (
        name, channel, whatsapp_template_name, subject, body_template,
        variables, is_active
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7)
      RETURNING id, name, channel, whatsapp_template_name, subject,
                body_template, variables, is_active, created_at, updated_at
    `;
    const values = [
      input.name,
      input.channel,
      input.whatsapp_template_name ?? null,
      input.subject ?? null,
      input.body_template,
      input.variables ?? [],
      input.is_active ?? true,
    ];
    const result = await this.pool.query(query, values);
    return this.mapRowToTemplate(result.rows[0]);
  }

  async getTemplate(id: string): Promise<NotificationTemplate | null> {
    const query = `
      SELECT id, name, channel, whatsapp_template_name, subject, body_template,
             variables, is_active, created_at, updated_at
      FROM notification_templates
      WHERE id = $1
    `;
    const result = await this.pool.query(query, [id]);
    if (result.rows.length === 0) return null;
    return this.mapRowToTemplate(result.rows[0]);
  }

  async getTemplateByNameAndChannel(
    name: string,
    channel: string
  ): Promise<NotificationTemplate | null> {
    const query = `
      SELECT id, name, channel, whatsapp_template_name, subject, body_template,
             variables, is_active, created_at, updated_at
      FROM notification_templates
      WHERE name = $1 AND channel = $2 AND is_active = TRUE
    `;
    const result = await this.pool.query(query, [name, channel]);
    if (result.rows.length === 0) return null;
    return this.mapRowToTemplate(result.rows[0]);
  }

  async listTemplates(channel?: string): Promise<NotificationTemplate[]> {
    let query: string;
    let values: any[];

    if (channel) {
      query = `
        SELECT id, name, channel, whatsapp_template_name, subject, body_template,
               variables, is_active, created_at, updated_at
        FROM notification_templates
        WHERE channel = $1 AND is_active = TRUE
        ORDER BY name
      `;
      values = [channel];
    } else {
      query = `
        SELECT id, name, channel, whatsapp_template_name, subject, body_template,
               variables, is_active, created_at, updated_at
        FROM notification_templates
        WHERE is_active = TRUE
        ORDER BY channel, name
      `;
      values = [];
    }

    const result = await this.pool.query(query, values);
    return result.rows.map((row) => this.mapRowToTemplate(row));
  }

  // ============================================================================
  // Logs
  // ============================================================================

  async createLog(input: CreateNotificationLogInput): Promise<NotificationLog> {
    const query = `
      INSERT INTO notification_logs (
        patient_id, appointment_id, invoice_id, prescription_id,
        channel, recipient, template_id, subject, body, status
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
      RETURNING id, patient_id, appointment_id, invoice_id, prescription_id,
                channel, recipient, template_id, subject, body, status,
                provider_message_id, provider_status, error_message,
                sent_at, delivered_at, read_at, created_at
    `;
    const values = [
      input.patient_id ?? null,
      input.appointment_id ?? null,
      input.invoice_id ?? null,
      input.prescription_id ?? null,
      input.channel,
      input.recipient,
      input.template_id ?? null,
      input.subject ?? null,
      input.body,
      'pending',
    ];
    const result = await this.pool.query(query, values);
    return this.mapRowToLog(result.rows[0]);
  }

  async getLog(id: string): Promise<NotificationLog | null> {
    const query = `
      SELECT id, patient_id, appointment_id, invoice_id, prescription_id,
             channel, recipient, template_id, subject, body, status,
             provider_message_id, provider_status, error_message,
             sent_at, delivered_at, read_at, created_at
      FROM notification_logs
      WHERE id = $1
    `;
    const result = await this.pool.query(query, [id]);
    if (result.rows.length === 0) return null;
    return this.mapRowToLog(result.rows[0]);
  }

  async findByProviderMessageId(providerMessageId: string): Promise<NotificationLog | null> {
    const result = await this.pool.query(
      `SELECT id, patient_id, appointment_id, invoice_id, prescription_id,
              channel, recipient, template_id, subject, body, status,
              provider_message_id, provider_status, error_message,
              sent_at, delivered_at, read_at, created_at
       FROM notification_logs
       WHERE provider_message_id = $1
       LIMIT 1`,
      [providerMessageId]
    );
    return result.rows.length > 0 ? this.mapRowToLog(result.rows[0]) : null;
  }

  async listLogs(filters: NotificationFilters): Promise<NotificationListResult> {
    const conditions: string[] = [];
    const values: any[] = [];
    let paramIndex = 1;

    if (filters.channel) {
      conditions.push(`channel = $${paramIndex++}`);
      values.push(filters.channel);
    }
    if (filters.status) {
      conditions.push(`status = $${paramIndex++}`);
      values.push(filters.status);
    }
    if (filters.recipient) {
      conditions.push(`recipient ILIKE $${paramIndex++}`);
      values.push(`%${filters.recipient}%`);
    }
    if (filters.patient_id) {
      conditions.push(`patient_id = $${paramIndex++}`);
      values.push(filters.patient_id);
    }
    if (filters.date_from) {
      conditions.push(`created_at >= $${paramIndex++}`);
      values.push(
        filters.date_from instanceof Date
          ? filters.date_from.toISOString()
          : filters.date_from
      );
    }
    if (filters.date_to) {
      conditions.push(`created_at <= $${paramIndex++}`);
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
      FROM notification_logs
      ${whereClause}
    `;
    const countResult = await this.pool.query(countQuery, values);
    const total = countResult.rows[0].total;

    const listQuery = `
      SELECT id, patient_id, appointment_id, invoice_id, prescription_id,
             channel, recipient, template_id, subject, body, status,
             provider_message_id, provider_status, error_message,
             sent_at, delivered_at, read_at, created_at
      FROM notification_logs
      ${whereClause}
      ORDER BY created_at DESC
      LIMIT $${paramIndex++} OFFSET $${paramIndex++}
    `;
    const listValues = [...values, limit, offset];
    const listResult = await this.pool.query(listQuery, listValues);

    return {
      notifications: listResult.rows.map((row) => this.mapRowToLog(row)),
      total,
      limit,
      offset,
    };
  }

  async updateLogStatus(
    id: string,
    status: string,
    providerMessageId?: string,
    providerStatus?: string,
    errorMessage?: string
  ): Promise<void> {
    const fields: string[] = [];
    const values: any[] = [];
    let paramIndex = 1;

    fields.push(`status = $${paramIndex++}`);
    values.push(status);

    if (providerMessageId !== undefined) {
      fields.push(`provider_message_id = $${paramIndex++}`);
      values.push(providerMessageId);
    }
    if (providerStatus !== undefined) {
      fields.push(`provider_status = $${paramIndex++}`);
      values.push(providerStatus);
    }
    if (errorMessage !== undefined) {
      fields.push(`error_message = $${paramIndex++}`);
      values.push(errorMessage);
    }

    if (status === 'sent') {
      fields.push(`sent_at = NOW()`);
    }
    if (status === 'delivered') {
      fields.push(`delivered_at = NOW()`);
    }
    if (status === 'read') {
      fields.push(`read_at = NOW()`);
    }

    fields.push(`updated_at = NOW()`);
    values.push(id);

    const query = `
      UPDATE notification_logs
      SET ${fields.join(', ')}
      WHERE id = $${paramIndex}
    `;
    await this.pool.query(query, values);
  }

  // ============================================================================
  // Private helpers
  // ============================================================================

  private mapRowToTemplate(row: any): NotificationTemplate {
    return {
      id: row.id,
      name: row.name,
      channel: row.channel,
      whatsapp_template_name: row.whatsapp_template_name,
      subject: row.subject,
      body_template: row.body_template,
      variables: Array.isArray(row.variables) ? row.variables : [],
      is_active: row.is_active,
      created_at: new Date(row.created_at),
      updated_at: new Date(row.updated_at),
    };
  }

  private mapRowToLog(row: any): NotificationLog {
    return {
      id: row.id,
      patient_id: row.patient_id,
      appointment_id: row.appointment_id,
      invoice_id: row.invoice_id,
      prescription_id: row.prescription_id,
      channel: row.channel,
      recipient: row.recipient,
      template_id: row.template_id,
      subject: row.subject,
      body: row.body,
      status: row.status,
      provider_message_id: row.provider_message_id,
      provider_status: row.provider_status,
      error_message: row.error_message,
      sent_at: row.sent_at ? new Date(row.sent_at) : undefined,
      delivered_at: row.delivered_at ? new Date(row.delivered_at) : undefined,
      read_at: row.read_at ? new Date(row.read_at) : undefined,
      created_at: new Date(row.created_at),
    };
  }
}