/**
 * Repositorio de plantillas BASE del sistema
 * Medical-System — Consultorio Médico Especializado (Venezuela)
 *
 * Principio SRP: solo acceso a datos de `specialty_templates`.
 */

import { Pool } from 'pg';
import { ISpecialtyTemplateRepository } from './specialty-templates.repository.interface';
import { SpecialtyTemplate } from './specialty-templates.types';
import { normalizeTemplateFields } from './specialty-templates.config';

const COLUMNS = `
  id, specialty_id, template_name, fields, is_system, created_at
`;

export class SpecialtyTemplateRepository implements ISpecialtyTemplateRepository {
  constructor(private readonly pool: Pool) {}

  async listBySpecialtyId(specialtyId: string): Promise<SpecialtyTemplate[]> {
    const result = await this.pool.query(
      `SELECT ${COLUMNS} FROM specialty_templates
       WHERE specialty_id = $1 AND is_system = TRUE
       ORDER BY template_name ASC`,
      [specialtyId]
    );
    return result.rows.map((row) => this.mapRow(row));
  }

  async findById(id: string): Promise<SpecialtyTemplate | null> {
    const result = await this.pool.query(
      `SELECT ${COLUMNS} FROM specialty_templates WHERE id = $1 LIMIT 1`,
      [id]
    );
    return result.rows[0] ? this.mapRow(result.rows[0]) : null;
  }

  private mapRow(row: any): SpecialtyTemplate {
    return {
      id: row.id,
      specialty_id: row.specialty_id,
      template_name: row.template_name,
      fields: normalizeTemplateFields(row.fields),
      is_system: row.is_system,
      created_at: row.created_at,
    };
  }
}
