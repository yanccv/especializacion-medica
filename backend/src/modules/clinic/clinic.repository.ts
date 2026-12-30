/**
 * Implementación del repositorio de configuración del consultorio
 * Medical-System — Consultorio Médico Especializado (Venezuela)
 * 
 * Principio SRP: Esta clase solo maneja el acceso a datos de clinic_config.
 * Principio DIP: Implementa IClinicConfigRepository (abstracción).
 * Principio LSP: Puede ser sustituida por cualquier otra implementación de la interfaz.
 */

import { Pool } from 'pg';
import { IClinicConfigRepository } from './clinic.repository.interface';
import {
  ClinicConfig,
  CreateClinicConfigInput,
  UpdateClinicConfigInput,
} from './clinic.types';

export class ClinicConfigRepository implements IClinicConfigRepository {
  constructor(private readonly client: Pool) {}

  async findById(id: string): Promise<ClinicConfig | null> {
    const query = `
      SELECT id, name, rif, address, city, state, phone, whatsapp, email,
             specialty_id, consultation_fee, currency, invoice_currencies, tax_rate,
             mpps_registration, license_number, establishment_code,
             point_of_sale, is_active, created_at, updated_at
      FROM clinic_config
      WHERE id = $1 AND deleted_at IS NULL
    `;
    const result = await this.client.query(query, [id]);
    if (result.rows.length === 0) return null;
    return this.mapRowToClinicConfig(result.rows[0]);
  }

  async findActive(): Promise<ClinicConfig | null> {
    const query = `
      SELECT id, name, rif, address, city, state, phone, whatsapp, email,
             specialty_id, consultation_fee, currency, invoice_currencies, tax_rate,
             mpps_registration, license_number, establishment_code,
             point_of_sale, is_active, created_at, updated_at
      FROM clinic_config
      WHERE is_active = TRUE AND deleted_at IS NULL
      LIMIT 1
    `;
    const result = await this.client.query(query);
    if (result.rows.length === 0) return null;
    return this.mapRowToClinicConfig(result.rows[0]);
  }

  async create(input: CreateClinicConfigInput): Promise<ClinicConfig> {
    const query = `
      INSERT INTO clinic_config (
        name, rif, address, city, state, phone, whatsapp, email,
        specialty_id, consultation_fee, currency, invoice_currencies, tax_rate,
        mpps_registration, license_number, establishment_code, point_of_sale
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17)
      RETURNING id, name, rif, address, city, state, phone, whatsapp, email,
                specialty_id, consultation_fee, currency, invoice_currencies, tax_rate,
                mpps_registration, license_number, establishment_code,
                point_of_sale, is_active, created_at, updated_at
    `;
    const values = [
      input.name,
      input.rif,
      input.address,
      input.city ?? null,
      input.state ?? null,
      input.phone ?? null,
      input.whatsapp ?? null,
      input.email ?? null,
      input.specialty_id ?? null,
      input.consultation_fee,
      input.currency ?? 'VES',
      JSON.stringify(input.invoice_currencies ?? [input.currency ?? 'VES']),
      input.tax_rate ?? 16.00,
      input.mpps_registration ?? null,
      input.license_number ?? null,
      input.establishment_code ?? null,
      input.point_of_sale ?? null,
    ];
    const result = await this.client.query(query, values);
    return this.mapRowToClinicConfig(result.rows[0]);
  }

  async update(
    id: string,
    input: UpdateClinicConfigInput
  ): Promise<ClinicConfig | null> {
    const fields: string[] = [];
    const values: any[] = [];
    let paramIndex = 1;

    if (input.name !== undefined) {
      fields.push(`name = $${paramIndex++}`);
      values.push(input.name);
    }
    if (input.address !== undefined) {
      fields.push(`address = $${paramIndex++}`);
      values.push(input.address);
    }
    if (input.city !== undefined) {
      fields.push(`city = $${paramIndex++}`);
      values.push(input.city);
    }
    if (input.state !== undefined) {
      fields.push(`state = $${paramIndex++}`);
      values.push(input.state);
    }
    if (input.phone !== undefined) {
      fields.push(`phone = $${paramIndex++}`);
      values.push(input.phone);
    }
    if (input.whatsapp !== undefined) {
      fields.push(`whatsapp = $${paramIndex++}`);
      values.push(input.whatsapp);
    }
    if (input.email !== undefined) {
      fields.push(`email = $${paramIndex++}`);
      values.push(input.email);
    }
    if (input.specialty_id !== undefined) {
      fields.push(`specialty_id = $${paramIndex++}`);
      values.push(input.specialty_id);
    }
    if (input.consultation_fee !== undefined) {
      fields.push(`consultation_fee = $${paramIndex++}`);
      values.push(input.consultation_fee);
    }
    if (input.currency !== undefined) {
      fields.push(`currency = $${paramIndex++}`);
      values.push(input.currency);
    }
    if (input.invoice_currencies !== undefined) {
      fields.push(`invoice_currencies = $${paramIndex++}::jsonb`);
      values.push(JSON.stringify(input.invoice_currencies));
    }
    if (input.tax_rate !== undefined) {
      fields.push(`tax_rate = $${paramIndex++}`);
      values.push(input.tax_rate);
    }
    if (input.mpps_registration !== undefined) {
      fields.push(`mpps_registration = $${paramIndex++}`);
      values.push(input.mpps_registration);
    }
    if (input.license_number !== undefined) {
      fields.push(`license_number = $${paramIndex++}`);
      values.push(input.license_number);
    }
    if (input.establishment_code !== undefined) {
      fields.push(`establishment_code = $${paramIndex++}`);
      values.push(input.establishment_code);
    }
    if (input.point_of_sale !== undefined) {
      fields.push(`point_of_sale = $${paramIndex++}`);
      values.push(input.point_of_sale);
    }

    if (fields.length === 0) {
      return this.findById(id);
    }

    fields.push(`updated_at = NOW()`);
    values.push(id);

    const query = `
      UPDATE clinic_config
      SET ${fields.join(', ')}
      WHERE id = $${paramIndex} AND deleted_at IS NULL
      RETURNING id, name, rif, address, city, state, phone, whatsapp, email,
                specialty_id, consultation_fee, currency, invoice_currencies, tax_rate,
                mpps_registration, license_number, establishment_code,
                point_of_sale, is_active, created_at, updated_at
    `;

    const result = await this.client.query(query, values);
    if (result.rows.length === 0) return null;
    return this.mapRowToClinicConfig(result.rows[0]);
  }

  async deactivate(id: string): Promise<boolean> {
    const query = `
      UPDATE clinic_config
      SET is_active = FALSE, deleted_at = NOW(), updated_at = NOW()
      WHERE id = $1 AND deleted_at IS NULL
      RETURNING id
    `;
    const result = await this.client.query(query, [id]);
    return result.rows.length > 0;
  }

  async rifExists(rif: string, excludeId?: string): Promise<boolean> {
    let query: string;
    let values: any[];

    if (excludeId) {
      query = `
        SELECT id FROM clinic_config
        WHERE rif = $1 AND id <> $2 AND deleted_at IS NULL
      `;
      values = [rif, excludeId];
    } else {
      query = `
        SELECT id FROM clinic_config
        WHERE rif = $1 AND deleted_at IS NULL
      `;
      values = [rif];
    }

    const result = await this.client.query(query, values);
    return result.rows.length > 0;
  }

  private mapRowToClinicConfig(row: any): ClinicConfig {
    return {
      id: row.id,
      name: row.name,
      rif: row.rif,
      address: row.address,
      city: row.city,
      state: row.state,
      phone: row.phone,
      whatsapp: row.whatsapp,
      email: row.email,
      specialty_id: row.specialty_id,
      consultation_fee: parseFloat(row.consultation_fee),
      currency: row.currency,
      invoice_currencies: Array.isArray(row.invoice_currencies) && row.invoice_currencies.length > 0
        ? row.invoice_currencies
        : [row.currency],
      tax_rate: parseFloat(row.tax_rate),
      mpps_registration: row.mpps_registration,
      license_number: row.license_number,
      establishment_code: row.establishment_code,
      point_of_sale: row.point_of_sale,
      is_active: row.is_active,
      created_at: new Date(row.created_at),
      updated_at: new Date(row.updated_at),
    };
  }
}