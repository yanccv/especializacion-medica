import {
  Medication,
  MedicationFilters,
  MedicationListResult,
  CreateMedicationInput,
  UpdateMedicationInput,
} from './medications.types';

export interface IMedicationRepository {
  list(filters: MedicationFilters): Promise<MedicationListResult>;
  findById(id: string): Promise<Medication | null>;
  create(input: CreateMedicationInput): Promise<Medication>;
  update(id: string, input: UpdateMedicationInput): Promise<Medication | null>;
  deactivate(id: string): Promise<Medication | null>;
}
