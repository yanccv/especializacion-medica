import {
  MedicalService,
  MedicalServiceFilters,
  CreateMedicalServiceInput,
  UpdateMedicalServiceInput,
} from './medical-services.types';

export interface IMedicalServiceRepository {
  list(filters?: MedicalServiceFilters): Promise<{ services: MedicalService[]; total: number }>;
  findById(id: string): Promise<MedicalService | null>;
  doctorExists(id: string): Promise<boolean>;
  isDoctorTitular(id: string): Promise<boolean>;
  create(input: CreateMedicalServiceInput): Promise<MedicalService>;
  update(id: string, input: UpdateMedicalServiceInput): Promise<MedicalService | null>;
  delete(id: string): Promise<boolean>;
}
