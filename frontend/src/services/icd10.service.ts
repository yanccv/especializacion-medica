import api from './api';

export interface Icd10Code {
  code: string;
  description: string;
  chapter: string | null;
  is_active: boolean;
}

export interface Icd10ListResponse {
  codes: Icd10Code[];
  total: number;
}

export const icd10Service = {
  async list(search?: string, limit = 20): Promise<Icd10ListResponse> {
    const response = await api.get('/icd10', { params: { search, limit } });
    return response.data?.data ?? { codes: [], total: 0 };
  },

  async getFrequentBySpecialty(specialtyId: string): Promise<Icd10Code[]> {
    const response = await api.get(`/specialties/${specialtyId}/icd10-frequent`);
    return response.data?.data?.codes ?? [];
  },

  async getByCode(code: string): Promise<Icd10Code> {
    const response = await api.get(`/icd10/${encodeURIComponent(code)}`);
    return response.data?.data;
  },
};
