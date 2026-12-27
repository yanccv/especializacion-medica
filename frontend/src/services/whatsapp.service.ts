import api from './api';

export interface WhatsAppConfigStatus {
  mode: 'mock' | 'live';
  effective_mode: 'disabled' | 'mock' | 'live';
  api_url: string;
  phone_number_id: string;
  verify_token_configured: boolean;
  access_token_configured: boolean;
  app_secret_configured: boolean;
  default_language: string;
  is_enabled: boolean;
  source: 'database' | 'environment';
  updated_at?: string | null;
}

export interface WhatsAppConfigInput {
  mode: 'mock' | 'live';
  apiUrl: string;
  phoneNumberId: string;
  /** Vacío conserva el token ya almacenado */
  accessToken: string;
  verifyToken: string;
  defaultLanguage: string;
  isEnabled: boolean;
}

export interface WhatsAppSendTestResult {
  message_id: string;
  mode: 'mock' | 'live';
  notification_id: string;
}

export const whatsappService = {
  async getConfig(): Promise<WhatsAppConfigStatus> {
    const response = await api.get('/whatsapp/config');
    return response.data.data;
  },

  async updateConfig(input: WhatsAppConfigInput): Promise<WhatsAppConfigStatus> {
    const response = await api.put('/whatsapp/config', input);
    return response.data.data;
  },

  async sendTest(to: string, body: string): Promise<WhatsAppSendTestResult> {
    const response = await api.post('/whatsapp/test', { to, body });
    return response.data.data;
  },
};
