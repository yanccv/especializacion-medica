/**
 * Pruebas del módulo ICD-10 — TDD
 * Medical-System — Consultorio Médico Especializado (Venezuela)
 */

import { Icd10Service } from './icd10.service';
import { IIcd10Repository } from './icd10.repository.interface';
import { Icd10Code } from './icd10.types';

describe('Icd10Service', () => {
  let service: Icd10Service;
  let repo: jest.Mocked<IIcd10Repository>;

  const sample: Icd10Code[] = [
    { code: 'I10', description: 'Hipertensión esencial (primaria)', chapter: 'Enfermedades del sistema circulatorio', is_active: true },
    { code: 'E11.9', description: 'Diabetes mellitus tipo 2 sin complicaciones', chapter: 'Enfermedades endocrinas', is_active: true },
    { code: 'Z00.00', description: 'Examen médico general adulto sin hallazgos', chapter: 'Factores que influyen en el estado de salud', is_active: true },
  ];

  beforeEach(() => {
    repo = {
      list: jest.fn(),
      findByCode: jest.fn(),
      findByCodes: jest.fn(),
    };
    service = new Icd10Service(repo);
  });

  it('lista códigos con búsqueda y paginación normalizada', async () => {
    repo.list.mockResolvedValue({ codes: [sample[0]], total: 1 });

    const result = await service.list({ search: '  hiper  ', limit: 10, offset: 0 });

    expect(repo.list).toHaveBeenCalledWith({ search: 'hiper', limit: 10, offset: 0 });
    expect(result.total).toBe(1);
    expect(result.codes[0].code).toBe('I10');
  });

  it('rechaza límite inválido', async () => {
    await expect(service.list({ limit: -1 })).rejects.toThrow('límite');
  });

  it('obtiene un código por su identificador CIE-10', async () => {
    repo.findByCode.mockResolvedValue(sample[1]);

    const result = await service.getByCode('e11.9');

    expect(repo.findByCode).toHaveBeenCalledWith('E11.9');
    expect(result.code?.code).toBe('E11.9');
  });

  it('retorna error cuando el código no existe', async () => {
    repo.findByCode.mockResolvedValue(null);

    const result = await service.getByCode('Z99.9');

    expect(result.error).toMatch(/no encontrado/i);
  });

  it('rechaza código vacío', async () => {
    const result = await service.getByCode('   ');
    expect(result.error).toMatch(/requerido/i);
  });

  it('resuelve códigos frecuentes preservando el orden solicitado', async () => {
    repo.findByCodes.mockResolvedValue([sample[2], sample[0]]);

    const result = await service.getFrequent(['Z00.00', 'I10', 'Z00.00', '  ']);

    expect(repo.findByCodes).toHaveBeenCalledWith(['Z00.00', 'I10']);
    expect(result.codes.map((c) => c.code)).toEqual(['Z00.00', 'I10']);
  });
});
