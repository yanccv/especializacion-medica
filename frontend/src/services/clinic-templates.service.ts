import api from './api';

export type TemplateFieldType =
  | 'text'
  | 'textarea'
  | 'number'
  | 'select'
  | 'date'
  | 'checkbox';

export interface TemplateField {
  id: string;
  name: string;
  label: string;
  type: TemplateFieldType;
  required: boolean;
  options: string[];
  order: number;
  visible: boolean;
}

export interface ClinicConsultationTemplate {
  id: string;
  clinic_config_id: string;
  specialty_id?: string | null;
  base_template_id?: string | null;
  template_name: string;
  fields: TemplateField[];
  is_active: boolean;
  created_by?: string | null;
  created_at: string;
  updated_at: string;
}

export interface CreateClinicTemplateData {
  specialty_id?: string;
  base_template_id?: string;
  template_name: string;
  fields: TemplateField[];
}

export const clinicTemplatesService = {
  async list(): Promise<ClinicConsultationTemplate[]> {
    const response = await api.get('/clinic/consultation-templates');
    return response.data?.data?.templates ?? [];
  },

  async getById(id: string): Promise<ClinicConsultationTemplate> {
    const response = await api.get(`/clinic/consultation-templates/${id}`);
    return response.data?.data;
  },

  async create(data: CreateClinicTemplateData): Promise<ClinicConsultationTemplate> {
    const response = await api.post('/clinic/consultation-templates', data);
    return response.data?.data;
  },

  async update(id: string, data: Partial<CreateClinicTemplateData>): Promise<ClinicConsultationTemplate> {
    const response = await api.put(`/clinic/consultation-templates/${id}`, data);
    return response.data?.data;
  },

  async activate(id: string): Promise<void> {
    await api.post(`/clinic/consultation-templates/${id}/activate`);
  },

  async remove(id: string): Promise<void> {
    await api.delete(`/clinic/consultation-templates/${id}`);
  },
};
