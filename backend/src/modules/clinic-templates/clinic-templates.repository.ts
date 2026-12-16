/**
 * Repositorio de plantillas personalizadas del consultorio
 * Medical-System — Consultorio Médico Especializado (Venezuela)
 *
 * Principio SRP: solo acceso a datos de `clinic_consultation_templates`.
 */

import { Pool } from 'pg';
import { IClinicTemplateRepository } from './clinic-templates.repository.interface';
import {
  ClinicConsultationTemplate,
  CreateClinicTemplateInput,
  UpdateClinicTemplateInput,
} from './clinic-templates.types';
import { normalizeTemplateFields } from '../specialty-templates/specialty-templates.config';

const COLUMNS = `
  id, clinic_config_id, specialty_id, base_template_id, template_name,
  fields, is_active, created_by, created_at, updated_at
`;

export class ClinicTemplateRepository implements IClinicTemplateRepository {
  constructor(private readonly pool: Pool) {}

  async listByClinic(clinicConfigId: string): Promise<ClinicConsultationTemplate[]> {
    const result = await this.pool.query(
      `SELECT ${COLUMNS} FROM clinic_consultation_templates
       WHERE clinic_config_id = $1
       ORDER BY is_active DESC, template_name ASC`,
      [clinicConfigId]
    );
    return result.rows.map((row) => this.mapRow(row));
  }

  async findById(id: string): Promise<ClinicConsultationTemplate | null> {
    const result = await this.pool.query(
      `SELECT ${COLUMNS} FROM clinic_consultation_templates WHERE id = $1 LIMIT 1`,
      [id]
    );
    return result.rows[0] ? this.mapRow(result.rows[0]) : null;
  }

  async create(input: CreateClinicTemplateInput): Promise<ClinicConsultationTemplate> {
    const fields = JSON.stringify(normalizeTemplateFields(input.fields));
    const result = await this.pool.query(
      `INSERT INTO clinic_consultation_templates (
         clinic_config_id, specialty_id, base_template_id, template_name,
         fields, is_active, created_by
       )
       VALUES ($1, $2, $3, $4, $5::jsonb, $6, $7)
       RETURNING ${COLUMNS}`,
      [
        input.clinic_config_id,
        input.specialty_id ?? null,
        input.base_template_id ?? null,
        input.template_name,
        fields,
        input.is_active ?? true,
        input.created_by ?? null,
      ]
    );
    return this.mapRow(result.rows[0]);
  }

  async update(
    id: string,
    input: UpdateClinicTemplateInput
  ): Promise<ClinicConsultationTemplate | null> {
    const sets: string[] = [];
    const values: any[] = [id];

    if (input.template_name !== undefined) {
      values.push(input.template_name);
      sets.push(`template_name = $${values.length}`);
    }
    if (input.fields !== undefined) {
      values.push(JSON.stringify(normalizeTemplateFields(input.fields)));
      sets.push(`fields = $${values.length}::jsonb`);
    }
    if (input.specialty_id !== undefined) {
      values.push(input.specialty_id || null);
      sets.push(`specialty_id = $${values.length}`);
    }

    if (sets.length === 0) {
      return this.findById(id);
    }

    sets.push(`updated_at = NOW()`);
    const result = await this.pool.query(
      `UPDATE clinic_consultation_templates
       SET ${sets.join(', ')}
       WHERE id = $1
       RETURNING ${COLUMNS}`,
      values
    );
    return result.rows[0] ? this.mapRow(result.rows[0]) : null;
  }

  async activate(id: string, clinicConfigId: string): Promise<void> {
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');
      await client.query(
        `UPDATE clinic_consultation_templates
         SET is_active = FALSE, updated_at = NOW()
         WHERE clinic_config_id = $1 AND is_active = TRUE`,
        [clinicConfigId]
      );
      await client.query(
        `UPDATE clinic_consultation_templates
         SET is_active = TRUE, updated_at = NOW()
         WHERE id = $1 AND clinic_config_id = $2`,
        [id, clinicConfigId]
      );
      await client.query('COMMIT');
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }

  async hasActive(clinicConfigId: string): Promise<boolean> {
    const result = await this.pool.query(
      `SELECT EXISTS(
         SELECT 1 FROM clinic_consultation_templates
         WHERE clinic_config_id = $1 AND is_active = TRUE
       ) AS has_active`,
      [clinicConfigId]
    );
    return result.rows[0]?.has_active === true;
  }

  async countUsages(id: string): Promise<number> {
    const result = await this.pool.query(
      `SELECT COUNT(*)::int AS total FROM consultations
       WHERE clinic_consultation_template_id = $1`,
      [id]
    );
    return result.rows[0]?.total ?? 0;
  }

  async remove(id: string): Promise<void> {
    await this.pool.query(
      `DELETE FROM clinic_consultation_templates WHERE id = $1`,
      [id]
    );
  }

  private mapRow(row: any): ClinicConsultationTemplate {
    return {
      id: row.id,
      clinic_config_id: row.clinic_config_id,
      specialty_id: row.specialty_id ?? null,
      base_template_id: row.base_template_id ?? null,
      template_name: row.template_name,
      fields: normalizeTemplateFields(row.fields),
      is_active: row.is_active,
      created_by: row.created_by ?? null,
      created_at: row.created_at,
      updated_at: row.updated_at,
    };
  }
}
