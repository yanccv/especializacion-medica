import api from './api';
import { Patient } from '@/types';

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
    return response.data;
  },

  async getById(id: string): Promise<Patient> {
    const response = await api.get(`/patients/${id}`);
    return response.data;
  },

  async getByCedula(cedulaType: string, cedulaNumber: string): Promise<Patient> {
    const response = await api.get(`/patients/cedula/${cedulaType}/${cedulaNumber}`);
    return response.data;
  },

  async create(data: any): Promise<Patient> {
    const response = await api.post('/patients', data);
    return response.data;
  },

  async update(id: string, data: any): Promise<Patient> {
    const response = await api.patch(`/patients/${id}`, data);
    return response.data;
  },

  async deactivate(id: string): Promise<void> {
    await api.delete(`/patients/${id}`);
  },
};