import { PrescriptionType, PrescriptionTypeFilters } from './prescription-types.types';

export interface IPrescriptionTypeRepository {
  list(filters?: PrescriptionTypeFilters): Promise<PrescriptionType[]>;
  findById(id: string): Promise<PrescriptionType | null>;
  findByCode(code: string): Promise<PrescriptionType | null>;
}
