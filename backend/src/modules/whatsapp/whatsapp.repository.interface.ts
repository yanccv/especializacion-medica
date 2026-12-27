/**
 * Interfaz del repositorio de configuración WhatsApp Business (DIP)
 */

export interface StoredWhatsAppConfig {
  id: number;
  mode: 'mock' | 'live';
  api_url: string;
  phone_number_id: string;
  access_token_encrypted: string | null;
  verify_token: string;
  default_language: string;
  is_enabled: boolean;
  updated_by: string | null;
  created_at: Date;
  updated_at: Date;
}

export interface UpsertWhatsAppConfigInput {
  mode: 'mock' | 'live';
  api_url: string;
  phone_number_id: string;
  access_token_encrypted: string | null;
  verify_token: string;
  default_language: string;
  is_enabled: boolean;
  updated_by?: string | null;
}

export interface IWhatsAppConfigRepository {
  get(): Promise<StoredWhatsAppConfig | null>;
  upsert(input: UpsertWhatsAppConfigInput): Promise<StoredWhatsAppConfig>;
}
