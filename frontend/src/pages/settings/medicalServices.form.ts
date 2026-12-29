export interface DoctorOption {
  id: string;
  full_name: string;
}

export interface DoctorCandidate {
  id: string;
  full_name: string;
  role_name?: string;
  is_active?: boolean;
}

/** Solo los usuarios activos con rol medico_titular pueden tener servicios médicos. */
export function filterTitularDoctors(users: DoctorCandidate[]): DoctorOption[] {
  return users
    .filter((u) => u.is_active !== false && u.role_name === 'medico_titular')
    .map((u) => ({ id: u.id, full_name: u.full_name }));
}
