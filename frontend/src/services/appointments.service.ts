import api from './api';
import { Appointment } from '@/types';

export interface AppointmentFilters {
  doctor_id?: string;
  patient_id?: string;
  status?: string;
  date_from?: string;
  date_to?: string;
  limit?: number;
  offset?: number;
}

export interface AppointmentListResponse {
  appointments: Appointment[];
  total: number;
  limit: number;
  offset: number;
}

export interface CreateAppointmentData {
  patient_id: string;
  doctor_id: string;
  specialty_id?: string;
  appointment_date: string;
  duration_min?: number;
  type?: string;
  reason?: string;
  notes?: string;
  price: number;
  currency?: 'VES' | 'USD' | 'COP';
}

export const appointmentsService = {
  async list(filters: AppointmentFilters = {}): Promise<AppointmentListResponse> {
    const response = await api.get('/appointments', { params: filters });
    return response.data;
  },

  async getById(id: string): Promise<Appointment> {
    const response = await api.get(`/appointments/${id}`);
    return response.data;
  },

  async create(data: CreateAppointmentData): Promise<Appointment> {
    const response = await api.post('/appointments', data);
    return response.data;
  },

  async update(id: string, data: any): Promise<Appointment> {
    const response = await api.patch(`/appointments/${id}`, data);
    return response.data;
  },

  async confirm(id: string): Promise<Appointment> {
    const response = await api.post(`/appointments/${id}/confirm`);
    return response.data;
  },

  async cancel(id: string, cancelledBy: 'patient' | 'doctor' = 'patient', reason?: string): Promise<Appointment> {
    const response = await api.post(`/appointments/${id}/cancel`, {
      cancelled_by: cancelledBy,
      reason,
    });
    return response.data;
  },

  async complete(id: string): Promise<Appointment> {
    const response = await api.post(`/appointments/${id}/complete`);
    return response.data;
  },
};