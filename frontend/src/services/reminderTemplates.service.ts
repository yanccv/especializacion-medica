import api from './api';
import { ReminderStageKey, ReminderTemplate } from '@/pages/settings/reminderTemplates.helpers';

export interface ReminderTemplateInput {
  specialty_id: string;
  reminder_stage: ReminderStageKey;
  channel: 'whatsapp' | 'email';
  body_template: string;
  subject?: string | null;
  is_active?: boolean;
}

export interface RenderedReminder {
  template_id: string;
  specialty_id: string | null;
  stage: ReminderStageKey;
  channel: string;
  whatsapp_template_name: string | null;
  body: string;
  missing_variables: string[];
}

export const reminderTemplatesService = {
  async list(specialtyId: string): Promise<ReminderTemplate[]> {
    const response = await api.get('/reminder-templates', { params: { specialty_id: specialtyId } });
    return response.data?.data ?? [];
  },

  async save(data: ReminderTemplateInput): Promise<ReminderTemplate> {
    const response = await api.post('/reminder-templates', data);
    return response.data?.data;
  },

  async restoreDefaults(specialtyId: string): Promise<ReminderTemplate[]> {
    const response = await api.post(`/reminder-templates/restore/${specialtyId}`);
    return response.data?.data ?? [];
  },

  async preview(data: {
    specialty_id: string;
    stage: ReminderStageKey;
    channel?: 'whatsapp' | 'email';
    variables: Record<string, string>;
  }): Promise<RenderedReminder> {
    const response = await api.post('/reminder-templates/preview', data);
    return response.data?.data;
  },
};
