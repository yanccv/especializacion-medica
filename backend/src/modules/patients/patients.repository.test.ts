/**
 * Pruebas del repositorio de pacientes — TDD
 * Medical-System — Consultorio Médico Especializado (Venezuela)
 *
 * Las columnas `cedula` y `full_name` son GENERATED ALWAYS en PostgreSQL, por
 * lo que no deben aparecer en INSERT ni en el SET de UPDATE.
 */

import { PatientRepository } from './patients.repository';

function buildRow() {
  return {
    id: 'patient-1',
    cedula_type: 'V',
    cedula_number: '12345678',
    cedula: 'V-12345678',
    first_name: 'Juan',
    last_name: 'Pérez',
    full_name: 'Juan Pérez',
    birth_date: '1990-05-10',
    gender: null,
    blood_type: null,
    phone: null,
    whatsapp: null,
    email: null,
    address: null,
    state: null,
    city: null,
    parish: null,
    ivss_number: null,
    emergency_contact_name: null,
    emergency_contact_phone: null,
    allergies: null,
    chronic_conditions: null,
    current_medications: null,
    consent_data_processing: false,
    consent_marketing: false,
    consent_whatsapp: false,
    created_by: null,
    created_at: '2026-12-13T00:00:00Z',
    updated_at: '2026-12-13T00:00:00Z',
    deleted_at: null,
  };
}

function buildPool() {
  const calls: Array<{ sql: string; values: any[] }> = [];
  const pool = {
    query: jest.fn(async (sql: string, values: any[] = []) => {
      calls.push({ sql, values });
      return { rows: [buildRow()] };
    }),
  };
  return { pool, calls };
}

function insertColumns(sql: string): string[] {
  const start = sql.indexOf('INSERT INTO patients (');
  const end = sql.indexOf(')', start);
  return sql
    .slice(start + 'INSERT INTO patients ('.length, end)
    .split(',')
    .map((column) => column.trim());
}

describe('PatientRepository.create', () => {
  it('no debería insertar las columnas generadas cedula ni full_name', async () => {
    const { pool, calls } = buildPool();
    const repository = new PatientRepository(pool as any);

    await repository.create({
      cedula_type: 'V',
      cedula_number: '12345678',
      first_name: 'Juan',
      last_name: 'Pérez',
      birth_date: '1990-05-10',
    });

    const { sql, values } = calls[0];
    const columns = insertColumns(sql);

    expect(columns).not.toContain('cedula');
    expect(columns).not.toContain('full_name');
    expect(values).toHaveLength(columns.length);
  });
});

describe('PatientRepository.update', () => {
  it('no debería actualizar la columna generada full_name', async () => {
    const { pool, calls } = buildPool();
    const repository = new PatientRepository(pool as any);

    await repository.update('patient-1', {
      first_name: 'Juan',
      last_name: 'Pérez',
    });

    const { sql } = calls[0];
    const setClause = sql.slice(sql.indexOf('SET'), sql.indexOf('RETURNING'));

    expect(setClause).not.toContain('full_name');
    expect(setClause).toContain('first_name');
    expect(setClause).toContain('last_name');
  });
});
