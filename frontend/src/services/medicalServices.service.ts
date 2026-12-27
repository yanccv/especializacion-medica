import api from './api';

export interface MedicalService {
  id: string;
  doctor_id: string;
  doctor_name?: string;
  name: string;
  description: string | null;
  unit_price: number;
  currency: 'VES' | 'USD' | 'COP';
  includes_iva: boolean;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface MedicalServiceFilters {
  doctor_id?: string;
  search?: string;
  include_inactive?: boolean;
  limit?: number;
  offset?: number;
}

export interface MedicalServiceInput {
  doctor_id: string;
  name: string;
  description?: string | null;
  unit_price: number;
  currency?: 'VES' | 'USD' | 'COP';
  includes_iva: boolean;
  is_active?: boolean;
}

export const medicalServicesService = {
  async list(filters: MedicalServiceFilters = {}): Promise<{ services: MedicalService[]; total: number }> {
    const response = await api.get('/medical-services', { params: filters });
    return { services: response.data.data ?? [], total: response.data.meta?.total ?? 0 };
  },

  async getById(id: string): Promise<MedicalService> {
    const response = await api.get(`/medical-services/${id}`);
    return response.data.data;
  },

  async create(input: MedicalServiceInput): Promise<MedicalService> {
    const response = await api.post('/medical-services', input);
    return response.data.data;
  },

  async update(id: string, input: Partial<MedicalServiceInput>): Promise<MedicalService> {
    const response = await api.put(`/medical-services/${id}`, input);
    return response.data.data;
  },

  async delete(id: string): Promise<void> {
    await api.delete(`/medical-services/${id}`);
  },
};
