/**
 * Servicio de citas — Lógica de negocio
 * Medical-System — Consultorio Médico Especializado (Venezuela)
 * 
 * Principio SRP: Solo maneja reglas de negocio de citas.
 * Principio DIP: Depende de IAppointmentRepository (abstracción).
 * Principio OCP: Se pueden agregar nuevas reglas de validación sin modificar el servicio.
 */

import { IAppointmentRepository } from './appointments.repository.interface';
import {
  CreateAppointmentInput,
  UpdateAppointmentInput,
  AppointmentResult,
  AppointmentFilters,
  AppointmentListResult,
} from './appointments.types';

export class AppointmentService {
  constructor(private readonly repository: IAppointmentRepository) {}

  /**
   * Obtiene una cita por su ID
   */
  async getAppointmentById(id: string): Promise<AppointmentResult> {
    try {
      if (!id) {
        return { appointment: null, error: 'ID de cita es requerido' };
      }

      const appointment = await this.repository.findById(id);
      if (!appointment) {
        return { appointment: null, error: 'Cita no encontrada' };
      }

      return { appointment };
    } catch (error: any) {
      return { appointment: null, error: error.message };
    }
  }

  /**
   * Crea una nueva cita
   * Valida que no haya solapamiento de horarios para el mismo doctor
   */
  async createAppointment(input: CreateAppointmentInput): Promise<AppointmentResult> {
    // Validar campos requeridos
    if (!input.patient_id) {
      return { appointment: null, error: 'ID de paciente es requerido' };
    }

    if (!input.doctor_id) {
      return { appointment: null, error: 'ID de doctor es requerido' };
    }

    if (!input.appointment_date) {
      return { appointment: null, error: 'Fecha y hora de la cita son requeridas' };
    }

    if (input.price < 0) {
      return { appointment: null, error: 'El precio no puede ser negativo' };
    }

    // Validar que la fecha sea en el futuro (zona horaria Venezuela UTC-4)
    const appointmentDate = new Date(input.appointment_date);
    const now = new Date();
    if (appointmentDate <= now) {
      return {
        appointment: null,
        error: 'La fecha de la cita debe ser en el futuro',
      };
    }

    // Validar duración
    const duration = input.duration_min ?? 30;
    if (duration <= 0 || duration > 60) {
      return {
        appointment: null,
        error: 'La duración debe estar entre 1 y 60 minutos',
      };
    }

    // Validar solapamiento de horarios para el mismo doctor
    const overlapExists = await this.repository.existsOverlap(
      input.doctor_id,
      input.appointment_date,
      duration
    );
    if (overlapExists) {
      return {
        appointment: null,
        error: 'Ya existe una cita para este doctor en el horario solicitado',
      };
    }

    try {
      const appointment = await this.repository.create({
        ...input,
        duration_min: duration,
      });
      return { appointment };
    } catch (error: any) {
      return { appointment: null, error: error.message };
    }
  }

  /**
   * Actualiza una cita existente
   */
  async updateAppointment(
    id: string,
    input: UpdateAppointmentInput
  ): Promise<AppointmentResult> {
    // Verificar que la cita exista
    const existing = await this.repository.findById(id);
    if (!existing) {
      return { appointment: null, error: 'Cita no encontrada' };
    }

    // Si se cambia la fecha o el doctor, validar solapamiento
    if (input.appointment_date || input.doctor_id || input.duration_min) {
      const doctorId = input.doctor_id ?? existing.doctor_id;
      const appointmentDate = input.appointment_date ?? existing.appointment_date;
      const duration = input.duration_min ?? existing.duration_min;

      const overlapExists = await this.repository.existsOverlap(
        doctorId,
        appointmentDate,
        duration,
        id // Excluir la cita actual de la validación
      );
      if (overlapExists) {
        return {
          appointment: null,
          error: 'Ya existe una cita para este doctor en el horario solicitado',
        };
      }

      // Validar que la nueva fecha sea en el futuro si se cambia
      if (input.appointment_date) {
        const newDate = new Date(input.appointment_date);
        if (newDate <= new Date()) {
          return {
            appointment: null,
            error: 'La fecha de la cita debe ser en el futuro',
          };
        }
      }
    }

    try {
      const appointment = await this.repository.update(id, input);
      if (!appointment) {
        return { appointment: null, error: 'No se pudo actualizar la cita' };
      }
      return { appointment };
    } catch (error: any) {
      return { appointment: null, error: error.message };
    }
  }

  /**
   * Cancela una cita (cambia estado a cancelled_patient o cancelled_doctor)
   */
  async cancelAppointment(
    id: string,
    cancelledBy: 'patient' | 'doctor',
    reason?: string
  ): Promise<AppointmentResult> {
    try {
      const existing = await this.repository.findById(id);
      if (!existing) {
        return { appointment: null, error: 'Cita no encontrada' };
      }

      if (existing.status === 'cancelled_patient' || existing.status === 'cancelled_doctor') {
        return {
          appointment: null,
          error: 'La cita ya está cancelada',
        };
      }

      const status = cancelledBy === 'patient' ? 'cancelled_patient' : 'cancelled_doctor';

      const appointment = await this.repository.update(id, {
        status,
        cancelled_reason: reason,
      });

      if (!appointment) {
        return { appointment: null, error: 'No se pudo cancelar la cita' };
      }

      return { appointment };
    } catch (error: any) {
      return { appointment: null, error: error.message };
    }
  }

  /**
   * Confirma una cita (cambia estado a confirmed)
   */
  async confirmAppointment(id: string): Promise<AppointmentResult> {
    try {
      const existing = await this.repository.findById(id);
      if (!existing) {
        return { appointment: null, error: 'Cita no encontrada' };
      }

      if (existing.status !== 'scheduled') {
        return {
          appointment: null,
          error: 'Solo se pueden confirmar citas programadas',
        };
      }

      const appointment = await this.repository.update(id, {
        status: 'confirmed',
      });

      if (!appointment) {
        return { appointment: null, error: 'No se pudo confirmar la cita' };
      }

      return { appointment };
    } catch (error: any) {
      return { appointment: null, error: error.message };
    }
  }

  /**
   * Marca una cita como completada
   */
  async completeAppointment(id: string): Promise<AppointmentResult> {
    try {
      const existing = await this.repository.findById(id);
      if (!existing) {
        return { appointment: null, error: 'Cita no encontrada' };
      }

      if (existing.status === 'completed') {
        return {
          appointment: null,
          error: 'La cita ya está completada',
        };
      }

      const appointment = await this.repository.update(id, {
        status: 'completed',
      });

      if (!appointment) {
        return { appointment: null, error: 'No se pudo completar la cita' };
      }

      return { appointment };
    } catch (error: any) {
      return { appointment: null, error: error.message };
    }
  }

  /**
   * Lista citas con filtros y paginación
   */
  async listAppointments(filters: AppointmentFilters): Promise<AppointmentListResult> {
    return this.repository.list(filters);
  }

  /**
   * Cuenta citas de un doctor en una fecha específica
   */
  async countAppointmentsByDoctorAndDate(
    doctor_id: string,
    date: string | Date
  ): Promise<number> {
    return this.repository.countByDoctorAndDate(doctor_id, date);
  }
}