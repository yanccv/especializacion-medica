import { CreateAppointmentData } from '@/services/appointments.service';

export interface AppointmentFormValues {
  patient_id: string;
  doctor_id: string;
  specialty_id: string;
  appointment_date: string; // datetime-local value
  duration_min: string;
  type: CreateAppointmentData['type'] | '';
  reason: string;
  notes: string;
  price: string;
  currency: 'VES' | 'USD' | 'COP';
}

export function emptyAppointmentForm(defaultDoctorId = '', defaultCurrency: 'VES' | 'USD' | 'COP' = 'VES'): AppointmentFormValues {
  return {
    patient_id: '',
    doctor_id: defaultDoctorId,
    specialty_id: '',
    appointment_date: '',
    duration_min: '30',
    type: 'first_visit',
    reason: '',
    notes: '',
    price: '',
    currency: defaultCurrency,
  };
}

export function toAppointmentPayload(values: AppointmentFormValues): CreateAppointmentData {
  return {
    patient_id: values.patient_id,
    doctor_id: values.doctor_id,
    specialty_id: values.specialty_id || undefined,
    appointment_date: new Date(values.appointment_date).toISOString(),
    duration_min: values.duration_min ? Number(values.duration_min) : 30,
    type: values.type || undefined,
    reason: values.reason.trim() || undefined,
    notes: values.notes.trim() || undefined,
    price: Number(values.price),
    currency: values.currency,
  };
}

export function validateAppointmentForm(values: AppointmentFormValues, now = new Date()): Record<string, string> {
  const errors: Record<string, string> = {};
  if (!values.patient_id) errors.patient_id = 'Seleccione un paciente.';
  if (!values.doctor_id) errors.doctor_id = 'Seleccione un médico.';
  if (!values.appointment_date) {
    errors.appointment_date = 'La fecha y hora son obligatorias.';
  } else {
    const date = new Date(values.appointment_date);
    if (Number.isNaN(date.getTime())) errors.appointment_date = 'Fecha y hora inválidas.';
    else if (date <= now) errors.appointment_date = 'La fecha debe ser en el futuro.';
  }
  const duration = Number(values.duration_min);
  if (!values.duration_min || !Number.isFinite(duration) || duration <= 0 || duration > 60) {
    errors.duration_min = 'La duración debe estar entre 1 y 60 minutos.';
  }
  const price = Number(values.price);
  if (values.price === '' || !Number.isFinite(price) || price < 0) {
    errors.price = 'Ingrese un monto válido (0 o mayor).';
  }
  return errors;
}

export function toLocalDateTimeInputValue(date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
  return `${local.getFullYear()}-${pad(local.getMonth() + 1)}-${pad(local.getDate())}T${pad(local.getHours())}:${pad(local.getMinutes())}`;
}
