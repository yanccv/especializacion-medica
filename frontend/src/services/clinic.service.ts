import api from './api';
import { ClinicConfig } from '@/types';

export const clinicService = {
  async getActive(): Promise<ClinicConfig | null> {
    const response = await api.get('/clinic/config');
    return response.data?.data ?? null;
  },

  async update(id: string, data: Partial<ClinicConfig>): Promise<ClinicConfig> {
    const response = await api.put(`/clinic/config/${id}`, data);
    return response.data?.data;
  },

  async create(data: Partial<ClinicConfig>): Promise<ClinicConfig> {
    const response = await api.post('/clinic/config', data);
    return response.data?.data;
  },
};
