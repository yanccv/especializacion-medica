/**
 * Adaptador del formulario de pacientes.
 * Separa la forma en que el navegador entrega los valores (strings, `''` para vacío)
 * del payload que espera la API (opcionales omitidos, textos recortados).
 */

import { Patient, PatientInput } from '@/types';

export interface PatientFormValues {
  cedula_type: 'V' | 'E';
  cedula_number: string;
  first_name: string;
  last_name: string;
  birth_date: string;
  gender: string;
  blood_type: string;
  phone: string;
  whatsapp: string;
  email: string;
  address: string;
  state: string;
  city: string;
  parish: string;
  ivss_number: string;
  emergency_contact_name: string;
  emergency_contact_phone: string;
  allergies: string;
  chronic_conditions: string;
  current_medications: string;
  consent_data_processing: boolean;
  consent_marketing: boolean;
  consent_whatsapp: boolean;
}

export function emptyPatientForm(): PatientFormValues {
  return {
    cedula_type: 'V',
    cedula_number: '',
    first_name: '',
    last_name: '',
    birth_date: '',
    gender: '',
    blood_type: '',
    phone: '',
    whatsapp: '',
    email: '',
    address: '',
    state: '',
    city: '',
    parish: '',
    ivss_number: '',
    emergency_contact_name: '',
    emergency_contact_phone: '',
    allergies: '',
    chronic_conditions: '',
    current_medications: '',
    consent_data_processing: false,
    consent_marketing: false,
    consent_whatsapp: false,
  };
}

export function toPatientFormValues(patient: Patient): PatientFormValues {
  return {
    cedula_type: patient.cedula_type,
    cedula_number: patient.cedula_number ?? '',
    first_name: patient.first_name ?? '',
    last_name: patient.last_name ?? '',
    birth_date: (patient.birth_date || '').slice(0, 10),
    gender: patient.gender ?? '',
    blood_type: patient.blood_type ?? '',
    phone: patient.phone ?? '',
    whatsapp: patient.whatsapp ?? '',
    email: patient.email ?? '',
    address: patient.address ?? '',
    state: patient.state ?? '',
    city: patient.city ?? '',
    parish: patient.parish ?? '',
    ivss_number: patient.ivss_number ?? '',
    emergency_contact_name: patient.emergency_contact_name ?? '',
    emergency_contact_phone: patient.emergency_contact_phone ?? '',
    allergies: patient.allergies ?? '',
    chronic_conditions: patient.chronic_conditions ?? '',
    current_medications: patient.current_medications ?? '',
    consent_data_processing: patient.consent_data_processing,
    consent_marketing: patient.consent_marketing,
    consent_whatsapp: patient.consent_whatsapp,
  };
}

function optional(value: string | undefined): string | undefined {
  return value?.trim() || undefined;
}

export function toPatientPayload(values: PatientFormValues): PatientInput {
  return {
    cedula_type: values.cedula_type,
    cedula_number: values.cedula_number.trim(),
    first_name: values.first_name.trim(),
    last_name: values.last_name.trim(),
    birth_date: values.birth_date,
    gender: optional(values.gender),
    blood_type: optional(values.blood_type),
    phone: optional(values.phone),
    whatsapp: optional(values.whatsapp),
    email: optional(values.email),
    address: optional(values.address),
    state: optional(values.state),
    city: optional(values.city),
    parish: optional(values.parish),
    ivss_number: optional(values.ivss_number),
    emergency_contact_name: optional(values.emergency_contact_name),
    emergency_contact_phone: optional(values.emergency_contact_phone),
    allergies: optional(values.allergies),
    chronic_conditions: optional(values.chronic_conditions),
    current_medications: optional(values.current_medications),
    consent_data_processing: values.consent_data_processing,
    consent_marketing: values.consent_marketing,
    consent_whatsapp: values.consent_whatsapp,
  };
}

export function validatePatientForm(values: PatientFormValues): Record<string, string> {
  const errors: Record<string, string> = {};

  if (!/^\d{6,12}$/.test(values.cedula_number.trim())) {
    errors.cedula_number = 'Ingrese entre 6 y 12 dígitos, sin puntos ni guiones.';
  }
  if (!values.first_name.trim()) errors.first_name = 'El nombre es obligatorio.';
  if (!values.last_name.trim()) errors.last_name = 'El apellido es obligatorio.';
  if (!values.birth_date) {
    errors.birth_date = 'La fecha de nacimiento es obligatoria.';
  } else if (values.birth_date > new Date().toISOString().slice(0, 10)) {
    errors.birth_date = 'La fecha de nacimiento no puede ser futura.';
  }
  if (values.email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values.email.trim())) {
    errors.email = 'Ingrese un correo válido (nombre@ejemplo.com).';
  }
  if (!values.consent_data_processing) {
    errors.consent_data_processing = 'Debe aceptar el tratamiento de datos para registrar al paciente.';
  }

  return errors;
}
