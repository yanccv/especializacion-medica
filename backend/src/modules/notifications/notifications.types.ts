/**
 * Tipos e interfaces del módulo Notifications (Correo y notificaciones)
 * Medical-System — Consultorio Médico Especializado (Venezuela)
 * 
 * Principio ISP: Interfaces específicas para el dominio de notificaciones.
 */

export type NotificationChannel = 'email' | 'whatsapp' | 'sms';

export type NotificationStatus =
  | 'pending'
  | 'sent'
  | 'delivered'
  | 'read'
  | 'failed'
  | 'bounced';

export interface NotificationTemplate {
  id: string;
  name: string;
  channel: NotificationChannel;
  whatsapp_template_name?: string;
  subject?: string;
  body_template: string;
  variables: string[];
  is_active: boolean;
  created_at: Date;
  updated_at: Date;
}

export interface CreateNotificationTemplateInput {
  name: string;
  channel: NotificationChannel;
  whatsapp_template_name?: string;
  subject?: string;
  body_template: string;
  variables?: string[];
  is_active?: boolean;
}

export interface NotificationLog {
  id: string;
  patient_id?: string;
  appointment_id?: string;
  invoice_id?: string;
  prescription_id?: string;
  channel: NotificationChannel;
  recipient: string;
  template_id?: string;
  subject?: string;
  body: string;
  status: NotificationStatus;
  provider_message_id?: string;
  provider_status?: string;
  error_message?: string;
  sent_at?: Date;
  delivered_at?: Date;
  read_at?: Date;
  created_at: Date;
}

export interface CreateNotificationLogInput {
  patient_id?: string;
  appointment_id?: string;
  invoice_id?: string;
  prescription_id?: string;
  channel: NotificationChannel;
  recipient: string;
  template_id?: string;
  subject?: string;
  body: string;
}

export interface EmailSendInput {
  to: string;
  subject: string;
  body: string;
  html?: string;
}

export interface EmailSendResult {
  success: boolean;
  message_id?: string;
  error?: string;
}

export interface NotificationFilters {
  channel?: NotificationChannel;
  status?: NotificationStatus;
  recipient?: string;
  patient_id?: string;
  date_from?: string | Date;
  date_to?: string | Date;
  limit?: number;
  offset?: number;
}

export interface NotificationListResult {
  notifications: NotificationLog[];
  total: number;
  limit: number;
  offset: number;
}

export interface NotificationResult {
  notification: NotificationLog | null;
  error?: string;
}