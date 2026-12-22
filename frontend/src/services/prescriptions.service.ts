import api from './api';

export interface MedicationHistoryItem {
  prescription_id: string;
  prescription_number: string | null;
  issue_date: string;
  doctor_id: string;
  diagnosis_summary: string | null;
  medication_id: string;
  medication_name: string;
  dcn: string | null;
  dosage: string;
  route: string;
  frequency: string;
  duration_days: number | null;
  quantity: number | null;
  instructions: string | null;
}

export interface MedicationHistoryResponse {
  patient_id: string;
  items: MedicationHistoryItem[];
  total: number;
}

export const prescriptionsService = {
  async getMedicationHistory(patientId: string, params: { limit?: number; offset?: number } = {}): Promise<MedicationHistoryResponse> {
    const response = await api.get(`/prescriptions/patient/${patientId}/history`, { params });
    return response.data.data;
  },
};
