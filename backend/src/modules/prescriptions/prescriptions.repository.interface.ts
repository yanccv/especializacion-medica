import {
  CreatePrescriptionInput,
  PrescriptionDetail,
  PrescriptionFilters,
  PrescriptionListResult,
} from './prescriptions.types';

export interface IPrescriptionRepository {
  list(filters?: PrescriptionFilters): Promise<PrescriptionListResult>;
  findById(id: string): Promise<PrescriptionDetail | null>;
  create(input: CreatePrescriptionInput & { items: Array<any> }): Promise<PrescriptionDetail>;
}
