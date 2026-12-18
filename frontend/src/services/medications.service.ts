import { api } from './api';

export interface Medication {
  id: string;
  dcn: string;
  brand_name: string | null;
  concentration: string | null;
  pharmaceutical_form: string | null;
  mpps_registration_number: string | null;
  is_controlled: boolean;
  controlled_schedule: string | null;
  is_active: boolean;
  created_at: string;
}

export interface MedicationFilters {
  search?: string;
  controlled?: boolean;
  includeInactive?: boolean;
  limit?: number;
}

export interface MedicationListResponse {
  medications: Medication[];
  total: number;
}

export type MedicationInput = {
  dcn: string;
  brand_name?: string | null;
  concentration?: string | null;
  pharmaceutical_form?: string | null;
  mpps_registration_number?: string | null;
  is_controlled?: boolean;
  controlled_schedule?: string | null;
  is_active?: boolean;
};

export const medicationsService = {
  async list(filters: MedicationFilters = {}): Promise<MedicationListResponse> {
    const response = await api.get('/medications', { params: filters });
    return response.data?.data ?? { medications: [], total: 0 };
  },

  async create(data: MedicationInput): Promise<Medication> {
    const response = await api.post('/medications', data);
    return response.data?.data;
  },

  async update(id: string, data: Partial<MedicationInput>): Promise<Medication> {
    const response = await api.put(`/medications/${id}`, data);
    return response.data?.data;
  },

  /** Borrado lógico: el registro se conserva para trazabilidad. */
  async remove(id: string): Promise<Medication> {
    const response = await api.delete(`/medications/${id}`);
    return response.data?.data;
  },
};
