/**
 * Repositorio de configuración WhatsApp Business
 * Medical-System — Consultorio Médico Especializado (Venezuela)
 *
 * Principio SRP: solo acceso a datos de whatsapp_config.
 */

import { Pool } from 'pg';
import {
  IWhatsAppConfigRepository,
  StoredWhatsAppConfig,
  UpsertWhatsAppConfigInput,
} from './whatsapp.repository.interface';

const COLUMNS = `id, mode, api_url, phone_number_id, access_token_encrypted,
                 verify_token, default_language, is_enabled, updated_by,
                 created_at, updated_at`;

export class WhatsAppConfigRepository implements IWhatsAppConfigRepository {
  constructor(private readonly pool: Pool) {}

  async get(): Promise<StoredWhatsAppConfig | null> {
    const result = await this.pool.query(`SELECT ${COLUMNS} FROM whatsapp_config WHERE id = 1`);
    return result.rows.length > 0 ? result.rows[0] : null;
  }

  async upsert(input: UpsertWhatsAppConfigInput): Promise<StoredWhatsAppConfig> {
    const result = await this.pool.query(
      `INSERT INTO whatsapp_config (
         id, mode, api_url, phone_number_id, access_token_encrypted,
         verify_token, default_language, is_enabled, updated_by
       )
       VALUES (1, $1, $2, $3, $4, $5, $6, $7, $8)
       ON CONFLICT (id) DO UPDATE SET
         mode = EXCLUDED.mode,
         api_url = EXCLUDED.api_url,
         phone_number_id = EXCLUDED.phone_number_id,
         access_token_encrypted = COALESCE(EXCLUDED.access_token_encrypted, whatsapp_config.access_token_encrypted),
         verify_token = EXCLUDED.verify_token,
         default_language = EXCLUDED.default_language,
         is_enabled = EXCLUDED.is_enabled,
         updated_by = EXCLUDED.updated_by,
         updated_at = NOW()
       RETURNING ${COLUMNS}`,
      [
        input.mode,
        input.api_url,
        input.phone_number_id,
        input.access_token_encrypted,
        input.verify_token,
        input.default_language,
        input.is_enabled,
        input.updated_by ?? null,
      ]
    );
    return result.rows[0];
  }
}
