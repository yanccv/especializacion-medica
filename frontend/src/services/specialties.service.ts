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
  async list(includeInactive = false): Promise<Specialty[]> {
    const response = await api.get('/specialties', { params: { includeInactive: includeInactive ? 'true' : undefined } });
    return response.data?.data?.specialties ?? [];
  },

  async create(data: { code: string; name: string; description?: string; default_duration_min?: number; handles_controlled_substances?: boolean; config?: any; is_active?: boolean }): Promise<Specialty> {
    const response = await api.post('/specialties', data);
    return response.data?.data;
  },

  async update(id: string, data: Partial<{ code: string; name: string; description?: string; default_duration_min?: number; handles_controlled_substances: boolean; config: any; is_active: boolean }>): Promise<Specialty> {
    const response = await api.put(`/specialties/${id}`, data);
    return response.data?.data;
  },

  async listBaseTemplates(specialtyId: string): Promise<BaseTemplate[]> {
    const response = await api.get(`/specialties/${specialtyId}/base-templates`);
    return response.data?.data?.templates ?? [];
  },
};
