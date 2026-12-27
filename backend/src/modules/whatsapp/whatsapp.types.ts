/**
 * Tipos del módulo WhatsApp Business API (Task 5.1)
 * Medical-System — Consultorio Médico Especializado (Venezuela)
 *
 * Principio ISP: contratos específicos para el canal WhatsApp.
 */

export type WhatsAppMode = 'mock' | 'live';
export type WhatsAppEffectiveMode = 'disabled' | 'mock' | 'live';
export type WhatsAppDeliveryStatus = 'sent' | 'delivered' | 'read' | 'failed';

export interface WhatsAppBusinessConfig {
  mode: WhatsAppMode;
  apiUrl: string;
  phoneNumberId: string;
  accessToken: string;
  verifyToken: string;
  appSecret?: string;
  defaultLanguage: string;
  isEnabled: boolean;
}

export interface WhatsAppConfigStatus {
  mode: WhatsAppMode;
  effective_mode: WhatsAppEffectiveMode;
  api_url: string;
  phone_number_id: string;
  verify_token_configured: boolean;
  access_token_configured: boolean;
  app_secret_configured: boolean;
  default_language: string;
  is_enabled: boolean;
  source: 'database' | 'environment';
  updated_at?: Date | null;
}

export interface WhatsAppConfigInput {
  mode?: WhatsAppMode;
  apiUrl?: string;
  phoneNumberId?: string;
  /** En blanco o undefined conserva el token ya almacenado */
  accessToken?: string;
  verifyToken?: string;
  defaultLanguage?: string;
  isEnabled?: boolean;
}

export interface WhatsAppTemplateSendInput {
  to: string;
  templateName: string;
  languageCode?: string;
  parameters?: Array<string | number>;
  patientId?: string;
  appointmentId?: string;
  invoiceId?: string;
  prescriptionId?: string;
}

export interface WhatsAppTextSendInput {
  to: string;
  body: string;
  patientId?: string;
}

export interface WhatsAppSendResult {
  success: boolean;
  messageId?: string;
  mode?: WhatsAppMode;
  error?: string;
  logId?: string;
}

export interface WhatsAppStatusUpdate {
  messageId: string;
  status: WhatsAppDeliveryStatus;
  timestamp?: string;
  errorCode?: number;
  errorTitle?: string;
}

export interface IWhatsAppProvider {
  sendTemplate(input: WhatsAppTemplateSendInput): Promise<WhatsAppSendResult>;
  sendText(input: WhatsAppTextSendInput): Promise<WhatsAppSendResult>;
}
