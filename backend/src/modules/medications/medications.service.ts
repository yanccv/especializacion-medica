/**
 * Servicio de medicamentos — Lógica de negocio
 * Medical-System — Consultorio Médico Especializado (Venezuela)
 */

import { IMedicationRepository } from './medications.repository.interface';
import {
  Medication,
  MedicationFilters,
  MedicationListResult,
  CreateMedicationInput,
  UpdateMedicationInput,
} from './medications.types';

type Result<T> = { error?: string } & T;

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export class MedicationService {
  constructor(private readonly repository: IMedicationRepository) {}

  async list(filters: MedicationFilters = {}): Promise<MedicationListResult> {
    const limit = filters.limit;
    const offset = filters.offset;
    if (limit !== undefined && (!Number.isInteger(limit) || limit < 0)) {
      throw new Error('El límite debe ser un entero positivo');
    }
    if (offset !== undefined && (!Number.isInteger(offset) || offset < 0)) {
      throw new Error('El offset debe ser un entero positivo');
    }
    return this.repository.list({
      search: filters.search?.trim() || undefined,
      controlled: typeof filters.controlled === 'boolean' ? filters.controlled : undefined,
      includeInactive: filters.includeInactive === true,
      limit,
      offset,
    });
  }

  async getById(id: string): Promise<Result<{ medication: Medication | null }>> {
    const normalized = (id || '').trim();
    if (!normalized) return { medication: null, error: 'ID de medicamento es requerido' };
    if (!UUID_REGEX.test(normalized)) return { medication: null, error: 'ID de medicamento inválido' };
    const medication = await this.repository.findById(normalized);
    if (!medication) return { medication: null, error: 'Medicamento no encontrado' };
    return { medication };
  }

  async create(input: CreateMedicationInput): Promise<Result<{ medication: Medication | null }>> {
    const dcn = (input.dcn || '').trim();
    if (!dcn) return { medication: null, error: 'El DCN (denominación común) es requerido' };

    const isControlled = input.is_controlled === true;
    const schedule = input.controlled_schedule?.trim() || null;
    if (isControlled && !schedule) {
      return { medication: null, error: 'El horario de control es requerido para medicamentos controlados' };
    }

    const medication = await this.repository.create({
      dcn,
      brand_name: input.brand_name?.trim() || null,
      concentration: input.concentration?.trim() || null,
      pharmaceutical_form: input.pharmaceutical_form?.trim() || null,
      mpps_registration_number: input.mpps_registration_number?.trim() || null,
      is_controlled: isControlled,
      controlled_schedule: schedule,
      is_active: input.is_active ?? true,
    });
    return { medication };
  }

  async update(id: string, input: UpdateMedicationInput): Promise<Result<{ medication: Medication | null }>> {
    const current = await this.getById(id);
    if (current.error || !current.medication) return current;

    const data: UpdateMedicationInput = { ...input };
    if (input.dcn !== undefined) {
      const dcn = input.dcn.trim();
      if (!dcn) return { medication: null, error: 'El DCN (denominación común) es requerido' };
      data.dcn = dcn;
    }
    if (input.brand_name !== undefined) data.brand_name = input.brand_name?.trim() || null;
    if (input.concentration !== undefined) data.concentration = input.concentration?.trim() || null;
    if (input.pharmaceutical_form !== undefined) data.pharmaceutical_form = input.pharmaceutical_form?.trim() || null;
    if (input.mpps_registration_number !== undefined) data.mpps_registration_number = input.mpps_registration_number?.trim() || null;
    if (input.controlled_schedule !== undefined) data.controlled_schedule = input.controlled_schedule?.trim() || null;

    const isControlled = input.is_controlled ?? current.medication.is_controlled;
    const schedule = (data.controlled_schedule !== undefined ? data.controlled_schedule : current.medication.controlled_schedule) ?? null;
    if (isControlled && !schedule && input.is_controlled === true) {
      return { medication: null, error: 'El horario de control es requerido para medicamentos controlados' };
    }
    data.is_controlled = isControlled;

    const medication = await this.repository.update(id, data);
    if (!medication) return { medication: null, error: 'Medicamento no encontrado' };
    return { medication };
  }

  /**
   * Borrado lógico: conserva el registro para trazabilidad de recetas.
   */
  async delete(id: string): Promise<Result<{ medication: Medication | null }>> {
    const current = await this.getById(id);
    if (current.error || !current.medication) return current;

    const medication = await this.repository.deactivate(id);
    if (!medication) return { medication: null, error: 'Medicamento no encontrado' };
    return { medication };
  }
}
