import api from './api';
import { Patient, PatientInput } from '@/types';

export interface PatientFilters {
  cedula?: string;
  name?: string;
  email?: string;
  phone?: string;
  limit?: number;
  offset?: number;
}

export interface PatientListResponse {
  patients: Patient[];
  total: number;
  limit: number;
  offset: number;
}

export const patientsService = {
  async list(filters: PatientFilters = {}): Promise<PatientListResponse> {
    const response = await api.get('/patients', { params: filters });
    const { data, meta } = response.data;
    return {
      patients: data ?? [],
      total: meta?.total ?? (data?.length ?? 0),
      limit: meta?.limit ?? 50,
      offset: meta?.offset ?? 0,
    };
  },

  async getById(id: string): Promise<Patient> {
    const response = await api.get(`/patients/${id}`);
    return response.data.data;
  },

  async getByCedula(cedulaType: string, cedulaNumber: string): Promise<Patient> {
    const response = await api.get(`/patients/cedula/${cedulaType}/${cedulaNumber}`);
    return response.data.data;
  },

  async create(data: PatientInput): Promise<Patient> {
    const response = await api.post('/patients', data);
    return response.data.data;
  },

  async update(id: string, data: PatientInput): Promise<Patient> {
    const response = await api.put(`/patients/${id}`, data);
    return response.data.data;
  },

  async deactivate(id: string): Promise<void> {
    await api.delete(`/patients/${id}`);
  },
};