import { User } from '@/types';

export interface DoctorFormValues {
  email: string;
  password: string;
  full_name: string;
  cedula: string;
  role_id: string;
  license_number: string;
  mpps_registration: string;
  phone: string;
  whatsapp: string;
  address: string;
  is_active: boolean;
}

export function emptyDoctorForm(roleId = ''): DoctorFormValues {
  return {
    email: '',
    password: '',
    full_name: '',
    cedula: '',
    role_id: roleId,
    license_number: '',
    mpps_registration: '',
    phone: '',
    whatsapp: '',
    address: '',
    is_active: true,
  };
}

export function toDoctorFormValues(user: User): DoctorFormValues {
  return {
    email: user.email || '',
    password: '',
    full_name: user.full_name || '',
    cedula: user.cedula || '',
    role_id: user.role_id || '',
    license_number: user.license_number || '',
    mpps_registration: user.mpps_registration || '',
    phone: user.phone || '',
    whatsapp: user.whatsapp || '',
    address: user.address || '',
    is_active: user.is_active !== false,
  };
}

export function toDoctorPayload(values: DoctorFormValues, isEdit: boolean): Record<string, unknown> {
  const payload: Record<string, unknown> = {
    email: values.email.trim(),
    full_name: values.full_name.trim(),
    cedula: values.cedula.trim(),
    role_id: values.role_id,
    license_number: values.license_number.trim() || undefined,
    mpps_registration: values.mpps_registration.trim() || undefined,
    phone: values.phone.trim() || undefined,
    whatsapp: values.whatsapp.trim() || undefined,
    address: values.address.trim() || undefined,
  };
  if (!isEdit) payload.password = values.password;
  else {
    if (values.password) payload.password = values.password; // ignored by backend update, but harmless
    payload.is_active = values.is_active;
  }
  return payload;
}

export function validateDoctorForm(values: DoctorFormValues, isEdit: boolean): Record<string, string> {
  const errors: Record<string, string> = {};
  if (!values.full_name.trim()) errors.full_name = 'El nombre es obligatorio.';
  if (!values.cedula.trim()) errors.cedula = 'La cédula es obligatoria.';
  if (!values.email.trim()) errors.email = 'El correo es obligatorio.';
  else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values.email)) errors.email = 'Correo inválido.';
  if (!isEdit && values.password.length < 6) errors.password = 'La contraseña debe tener al menos 6 caracteres.';
  if (!values.role_id) errors.role_id = 'Seleccione un rol.';
  return errors;
}
