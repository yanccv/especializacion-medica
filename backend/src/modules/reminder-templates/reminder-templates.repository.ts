/**
 * Repositorio de plantillas de recordatorio según especialidad
 * Medical-System — Consultorio Médico Especializado (Venezuela)
 *
 * Principio SRP: solo acceso a datos de notification_templates.
 */

import { Pool } from 'pg';
import {
  NormalizedReminderTemplateInput,
  ReminderChannel,
  ReminderStage,
  ReminderTemplateRecord,
} from './reminder-templates.helpers';

export interface ReminderTemplatesFilter {
  specialty_id?: string;
  channel?: ReminderChannel;
  stage?: ReminderStage;
}

export class ReminderTemplateRepository {
  constructor(private readonly pool: Pool) {}

  async list(filters: ReminderTemplatesFilter = {}): Promise<ReminderTemplateRecord[]> {
    const conditions: string[] = ['is_active = TRUE'];
    const values: any[] = [];
    let index = 1;

    if (filters.specialty_id) {
      conditions.push(`specialty_id = $${index++}`);
      values.push(filters.specialty_id);
    }
    if (filters.channel) {
      conditions.push(`channel = $${index++}`);
      values.push(filters.channel);
    }
    if (filters.stage) {
      conditions.push(`reminder_stage = $${index++}`);
      values.push(filters.stage);
    }

    const result = await this.pool.query(
      `SELECT id, name, channel, whatsapp_template_name, subject, body_template,
              variables, specialty_id, reminder_stage, is_active, created_at, updated_at
       FROM notification_templates
       WHERE ${conditions.join(' AND ')}
       ORDER BY specialty_id NULLS LAST, reminder_stage, channel`,
      values
    );
    return result.rows.map((row) => this.mapRow(row));
  }

  async findById(id: string): Promise<ReminderTemplateRecord | null> {
    const result = await this.pool.query(
      `SELECT id, name, channel, whatsapp_template_name, subject, body_template,
              variables, specialty_id, reminder_stage, is_active, created_at, updated_at
       FROM notification_templates
       WHERE id = $1`,
      [id]
    );
    return result.rows[0] ? this.mapRow(result.rows[0]) : null;
  }

  async findBySpecialtyStage(
    specialtyId: string,
    channel: ReminderChannel,
    stage: ReminderStage
  ): Promise<ReminderTemplateRecord | null> {
    const result = await this.pool.query(
      `SELECT id, name, channel, whatsapp_template_name, subject, body_template,
              variables, specialty_id, reminder_stage, is_active, created_at, updated_at
       FROM notification_templates
       WHERE specialty_id = $1 AND channel = $2 AND reminder_stage = $3
       LIMIT 1`,
      [specialtyId, channel, stage]
    );
    return result.rows[0] ? this.mapRow(result.rows[0]) : null;
  }

  async upsert(input: NormalizedReminderTemplateInput): Promise<ReminderTemplateRecord> {
    const result = await this.pool.query(
      `INSERT INTO notification_templates (
         name, channel, whatsapp_template_name, subject, body_template, variables,
         is_active, specialty_id, reminder_stage
       ) VALUES ($1, $2, $3, $4, $5, $6::jsonb, $7, $8, $9)
       ON CONFLICT (specialty_id, channel, reminder_stage)
         WHERE specialty_id IS NOT NULL AND reminder_stage IS NOT NULL
       DO UPDATE SET
         name = EXCLUDED.name,
         whatsapp_template_name = EXCLUDED.whatsapp_template_name,
         subject = EXCLUDED.subject,
         body_template = EXCLUDED.body_template,
         variables = EXCLUDED.variables,
         is_active = EXCLUDED.is_active,
         updated_at = NOW()
       RETURNING id, name, channel, whatsapp_template_name, subject, body_template,
                 variables, specialty_id, reminder_stage, is_active, created_at, updated_at`,
      [
        input.name,
        input.channel,
        input.whatsapp_template_name,
        input.subject,
        input.body_template,
        JSON.stringify(input.variables),
        input.is_active,
        input.specialty_id,
        input.reminder_stage,
      ]
    );
    return this.mapRow(result.rows[0]);
  }

  async restoreDefaults(specialtyId: string): Promise<ReminderTemplateRecord[]> {
    const result = await this.pool.query(
      `INSERT INTO notification_templates (
         name, channel, whatsapp_template_name, subject, body_template, variables,
         is_active, specialty_id, reminder_stage
       )
       SELECT
         CASE stages.stage
           WHEN 'confirmation' THEN 'confirmacion_cita'
           WHEN 'reminder_48h' THEN 'recordatorio_48h'
           WHEN 'reminder_24h' THEN 'recordatorio_24h'
           ELSE 'recordatorio_dia_cita'
         END,
         'whatsapp',
         CASE stages.stage
           WHEN 'confirmation' THEN 'appointment_confirmation'
           WHEN 'reminder_48h' THEN 'appointment_reminder_48h'
           WHEN 'reminder_24h' THEN 'appointment_reminder_24h'
           ELSE 'appointment_reminder_day'
         END,
         NULL,
         COALESCE(
           NULLIF(TRIM(s.config #>> ARRAY['reminder_messages', stages.stage]), ''),
           NULLIF(TRIM(s.config #>> ARRAY['reminder_messages', 'reminder_24h']), '')
         ),
         '["nombre", "doctor", "fecha", "hora", "direccion", "indicaciones_especialidad"]'::jsonb,
         TRUE,
         s.id,
         stages.stage
       FROM specialties s
       CROSS JOIN (VALUES ('confirmation'), ('reminder_48h'), ('reminder_24h'), ('reminder_day')) AS stages(stage)
       WHERE s.id = $1
         AND COALESCE(
               NULLIF(TRIM(s.config #>> ARRAY['reminder_messages', stages.stage]), ''),
               NULLIF(TRIM(s.config #>> ARRAY['reminder_messages', 'reminder_24h']), '')
             ) IS NOT NULL
       ON CONFLICT (specialty_id, channel, reminder_stage)
         WHERE specialty_id IS NOT NULL AND reminder_stage IS NOT NULL
       DO UPDATE SET
         body_template = EXCLUDED.body_template,
         variables = EXCLUDED.variables,
         is_active = TRUE,
         updated_at = NOW()
       RETURNING id, name, channel, whatsapp_template_name, subject, body_template,
                 variables, specialty_id, reminder_stage, is_active, created_at, updated_at`,
      [specialtyId]
    );
    return result.rows.map((row) => this.mapRow(row));
  }

  private mapRow(row: any): ReminderTemplateRecord {
    return {
      id: row.id,
      name: row.name,
      channel: row.channel,
      whatsapp_template_name: row.whatsapp_template_name,
      subject: row.subject,
      body_template: row.body_template,
      variables: Array.isArray(row.variables) ? row.variables : [],
      specialty_id: row.specialty_id,
      reminder_stage: row.reminder_stage,
      is_active: row.is_active,
      created_at: new Date(row.created_at),
      updated_at: new Date(row.updated_at),
    };
  }
}
