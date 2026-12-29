/**
 * Servicio de servicios médicos — Lógica de negocio
 * Medical-System — Consultorio Médico Especializado (Venezuela)
 */

import { IMedicalServiceRepository } from './medical-services.repository.interface';
import { normalizeMedicalServiceInput } from './medical-services.validation';
import {
  MedicalService,
  MedicalServiceFilters,
  CreateMedicalServiceInput,
  UpdateMedicalServiceInput,
} from './medical-services.types';

export interface MedicalServiceResult {
  service?: MedicalService;
  services?: MedicalService[];
  total?: number;
  error?: string;
}

export class MedicalServiceService {
  constructor(private readonly repository: IMedicalServiceRepository) {}

  async list(filters: MedicalServiceFilters = {}): Promise<MedicalServiceResult> {
    try {
      const result = await this.repository.list(filters);
      return { services: result.services, total: result.total };
    } catch (error: any) {
      return { error: error.message };
    }
  }

  async getById(id: string): Promise<MedicalServiceResult> {
    if (!id) return { error: 'ID de servicio es requerido' };
    try {
      const service = await this.repository.findById(id);
      return service ? { service } : { error: 'Servicio médico no encontrado' };
    } catch (error: any) {
      return { error: error.message };
    }
  }

  async create(input: CreateMedicalServiceInput): Promise<MedicalServiceResult> {
    const { value, error } = normalizeMedicalServiceInput(input);
    if (error || !value) return { error };
    if (!value.doctor_id) return { error: 'El médico es requerido' };
    if (!value.name) return { error: 'El nombre del servicio es requerido' };
    if (value.unit_price === undefined) return { error: 'El precio unitario es requerido' };

    try {
      if (!(await this.repository.isDoctorTitular(value.doctor_id))) {
        return { error: 'El usuario indicado no es un médico titular activo' };
      }
      const service = await this.repository.create({
        doctor_id: value.doctor_id,
        name: value.name,
        description: value.description ?? null,
        unit_price: value.unit_price,
        currency: value.currency ?? 'VES',
        includes_iva: value.includes_iva ?? false,
        is_active: value.is_active ?? true,
      });
      return { service };
    } catch (error: any) {
      return { error: error.message };
    }
  }

  async update(id: string, input: UpdateMedicalServiceInput): Promise<MedicalServiceResult> {
    if (!id) return { error: 'ID de servicio es requerido' };
    const { value, error } = normalizeMedicalServiceInput(input);
    if (error || !value) return { error };

    try {
      if (value.doctor_id && !(await this.repository.isDoctorTitular(value.doctor_id))) {
        return { error: 'El usuario indicado no es un médico titular activo' };
      }
      const service = await this.repository.update(id, value);
      return service ? { service } : { error: 'Servicio médico no encontrado' };
    } catch (error: any) {
      return { error: error.message };
    }
  }

  async delete(id: string): Promise<{ success: boolean; error?: string }> {
    if (!id) return { success: false, error: 'ID de servicio es requerido' };
    try {
      const deleted = await this.repository.delete(id);
      return deleted ? { success: true } : { success: false, error: 'Servicio médico no encontrado' };
    } catch (error: any) {
      return { success: false, error: error.message };
    }
  }
}
