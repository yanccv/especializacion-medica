import api from './api';
import { Consultation } from '@/types';

export interface ConsultationFilters {
  patient_id?: string;
  doctor_id?: string;
  signed?: boolean;
  date_from?: string;
  date_to?: string;
  limit?: number;
  offset?: number;
}

export interface ConsultationListResponse {
  consultations: Consultation[];
  total: number;
  limit: number;
  offset: number;
}

export interface CreateConsultationData {
  appointment_id?: string;
  patient_id: string;
  doctor_id: string;
  clinic_consultation_template_id?: string;
  chief_complaint?: string;
  history_present_illness?: string;
  past_medical_history?: string;
  family_history?: string;
  social_history?: string;
  physical_exam?: string;
  vital_signs?: any;
  custom_fields_values?: any;
  treatment_plan?: string;
  follow_up_instructions?: string;
  medical_leave_days?: number;
  medical_leave_start?: string;
  medical_leave_end?: string;
}

export interface CreateDiagnosisData {
  consultation_id: string;
  icd10_code: string;
  is_primary?: boolean;
  notes?: string;
}

export const consultationsService = {
  async list(filters: ConsultationFilters = {}): Promise<ConsultationListResponse> {
    const response = await api.get('/consultations', { params: filters });
    const { data, meta } = response.data;
    return {
      consultations: data ?? [],
      total: meta?.total ?? (data?.length ?? 0),
      limit: meta?.limit ?? 50,
      offset: meta?.offset ?? 0,
    };
  },

  async getById(id: string): Promise<Consultation> {
    const response = await api.get(`/consultations/${id}`);
    return response.data.data;
  },

  async getByAppointmentId(appointmentId: string): Promise<Consultation> {
    const response = await api.get(`/consultations/appointment/${appointmentId}`);
    return response.data.data;
  },

  async create(data: CreateConsultationData): Promise<Consultation> {
    const response = await api.post('/consultations', data);
    return response.data.data;
  },

  async update(id: string, data: any): Promise<Consultation> {
    const response = await api.put(`/consultations/${id}`, data);
    return response.data.data;
  },

  async sign(id: string, digitalSignatureHash: string): Promise<Consultation> {
    const response = await api.post(`/consultations/${id}/sign`, {
      digital_signature_hash: digitalSignatureHash,
    });
    return response.data.data;
  },

  async addDiagnosis(data: CreateDiagnosisData): Promise<any> {
    const response = await api.post(`/consultations/${data.consultation_id}/diagnoses`, {
      icd10_code: data.icd10_code,
      is_primary: data.is_primary,
      notes: data.notes,
    });
    return response.data.data;
  },

  async getDiagnoses(consultationId: string): Promise<any[]> {
    const response = await api.get(`/consultations/${consultationId}/diagnoses`);
    return response.data.data ?? [];
  },
};