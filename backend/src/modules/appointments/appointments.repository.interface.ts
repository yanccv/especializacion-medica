/**
 * Interfaz del repositorio de citas
 * 
 * Principio DIP: Los servicios dependen de esta abstracción.
 * Principio ISP: Solo expone métodos del dominio de citas.
 * Principio LSP: Cualquier implementación es sustituible.
 */

import {
  Appointment,
  CreateAppointmentInput,
  UpdateAppointmentInput,
  AppointmentFilters,
  AppointmentListResult,
} from './appointments.types';

export interface IAppointmentRepository {
  findById(id: string): Promise<Appointment | null>;
  create(input: CreateAppointmentInput): Promise<Appointment>;
  update(
    id: string,
    input: UpdateAppointmentInput
  ): Promise<Appointment | null>;
  deactivate(id: string): Promise<boolean>;
  list(filters: AppointmentFilters): Promise<AppointmentListResult>;
  existsOverlap(
    doctor_id: string,
    appointment_date: string | Date,
    duration_min: number,
    excludeId?: string
  ): Promise<boolean>;
  countByDoctorAndDate(
    doctor_id: string,
    date: string | Date
  ): Promise<number>;
}