import { describe, it, expect } from 'vitest';
import { filterTitularDoctors } from './medicalServices.form';

describe('filterTitularDoctors', () => {
  it('devuelve solo usuarios activos con rol medico_titular', () => {
    const result = filterTitularDoctors([
      { id: 'd1', full_name: 'Dra. López', role_name: 'medico_titular', is_active: true },
      { id: 'a1', full_name: 'Admin', role_name: 'administrador', is_active: true },
      { id: 'as1', full_name: 'Asistente', role_name: 'asistente', is_active: true },
      { id: 'd2', full_name: 'Dr. Inactivo', role_name: 'medico_titular', is_active: false },
      { id: 'd3', full_name: 'Dr. Sin estado', role_name: 'medico_titular' },
    ]);
    expect(result).toEqual([
      { id: 'd1', full_name: 'Dra. López' },
      { id: 'd3', full_name: 'Dr. Sin estado' },
    ]);
  });

  it('devuelve lista vacía si no hay médicos titulares', () => {
    expect(filterTitularDoctors([{ id: 'a1', full_name: 'Admin', role_name: 'administrador' }])).toEqual([]);
  });
});
