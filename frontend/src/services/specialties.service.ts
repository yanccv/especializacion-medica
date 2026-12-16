import api from './api';
import { TemplateField } from './clinic-templates.service';

export interface Specialty {
  id: string;
  code: string;
  name: string;
  description?: string | null;
  is_active: boolean;
  config?: Record<string, unknown>;
}

export interface BaseTemplate {
  id: string;
  specialty_id: string;
  template_name: string;
  fields: TemplateField[];
  is_active: boolean;
}

export const specialtiesService = {
  async list(): Promise<Specialty[]> {
    const response = await api.get('/specialties');
    return response.data?.data?.specialties ?? [];
  },

  async listBaseTemplates(specialtyId: string): Promise<BaseTemplate[]> {
    const response = await api.get(`/specialties/${specialtyId}/base-templates`);
    return response.data?.data?.templates ?? [];
  },
};
