import api from './api';
import { NotificationTemplate, NotificationLog } from '@/types';

export interface CreateTemplateData {
  name: string;
  channel: 'email' | 'whatsapp' | 'sms';
  whatsapp_template_name?: string;
  subject?: string;
  body_template: string;
  variables?: string[];
}

export interface SendEmailTemplateData {
  template_id: string;
  recipient: string;
  template_values?: Record<string, string>;
  patient_id?: string;
  appointment_id?: string;
  invoice_id?: string;
  prescription_id?: string;
}

export interface SendEmailData {
  to: string;
  subject: string;
  body: string;
  html?: string;
}

export const notificationsService = {
  async createTemplate(data: CreateTemplateData): Promise<any> {
    const response = await api.post('/notifications/templates', data);
    return response.data.data;
  },

  async listTemplates(channel?: string): Promise<any> {
    const response = await api.get('/notifications/templates', { params: channel ? { channel } : {} });
    return response.data.data ?? [];
  },

  async getTemplate(id: string): Promise<any> {
    const response = await api.get(`/notifications/templates/${id}`);
    return response.data.data;
  },

  async sendEmail(data: SendEmailData): Promise<any> {
    const response = await api.post('/notifications/email', data);
    return response.data.data;
  },

  async sendEmailTemplate(data: SendEmailTemplateData): Promise<any> {
    const response = await api.post('/notifications/send-email-template', data);
    return response.data.data;
  },

  async listLogs(filters: any = {}): Promise<any> {
    const response = await api.get('/notifications/logs', { params: filters });
    return response.data.data ?? [];
  },

  async getLog(id: string): Promise<any> {
    const response = await api.get(`/notifications/logs/${id}`);
    return response.data.data;
  },

  async renderTemplate(template: string, values: Record<string, string>): Promise<any> {
    const response = await api.post('/notifications/render-template', { template, values });
    return response.data.data;
  },
};