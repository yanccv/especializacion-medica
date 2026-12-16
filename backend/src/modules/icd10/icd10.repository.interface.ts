/**
 * Interfaz del repositorio ICD-10
 * Principio DIP: el servicio depende de esta abstracción.
 */

import { Icd10Code, Icd10Filters, Icd10ListResult } from './icd10.types';

export interface IIcd10Repository {
  list(filters: Icd10Filters): Promise<Icd10ListResult>;
  findByCode(code: string): Promise<Icd10Code | null>;
  findByCodes(codes: string[]): Promise<Icd10Code[]>;
}
