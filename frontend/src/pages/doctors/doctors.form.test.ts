import { describe, expect, it } from 'vitest';
import { emptyDoctorForm, toDoctorPayload, validateDoctorForm } from './doctors.form';

describe('doctors.form', () => {
  it('valida campos requeridos al crear', () => {
    const errors = validateDoctorForm(emptyDoctorForm(), false);
    expect(errors.full_name).toBeTruthy();
    expect(errors.email).toBeTruthy();
    expect(errors.cedula).toBeTruthy();
    expect(errors.password).toBeTruthy();
    expect(errors.role_id).toBeTruthy();
  });

  it('no exige password al editar', () => {
    const errors = validateDoctorForm({ ...emptyDoctorForm('r1'), full_name: 'Dr', cedula: 'V-1', email: 'a@b.com' }, true);
    expect(errors.password).toBeUndefined();
  });

  it('arma payload sin password vacío en edición', () => {
    const payload = toDoctorPayload({ ...emptyDoctorForm('r1'), full_name: 'Dr A', cedula: 'V-1', email: 'a@b.com', phone: '' }, true);
    expect(payload.password).toBeUndefined();
    expect(payload.phone).toBeUndefined();
    expect(payload.full_name).toBe('Dr A');
  });
});
