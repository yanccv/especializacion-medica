/**
 * Controlador de citas
 * Medical-System — Consultorio Médico Especializado (Venezuela)
 * 
 * Principio SRP: Solo maneja entrada/salida HTTP. Delega la lógica al servicio.
 */

import { Request, Response } from 'express';
import { AppointmentService } from './appointments.service';

export interface AuthenticatedRequest extends Request {
  user?: {
    id: string;
    email: string;
    role_id: string;
    role_name: string;
    permissions: string[];
  };
}

/**
 * GET /api/v1/appointments
 * Listar citas con filtros y paginación
 */
export async function listAppointmentsController(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  const appointmentService: AppointmentService = req.app.locals.appointmentService;

  const filters: any = {
    doctor_id: req.query.doctor_id as string,
    patient_id: req.query.patient_id as string,
    specialty_id: req.query.specialty_id as string,
    status: req.query.status as any,
    type: req.query.type as any,
    date_from: req.query.date_from as string,
    date_to: req.query.date_to as string,
    limit: req.query.limit ? parseInt(req.query.limit as string, 10) : undefined,
    offset: req.query.offset ? parseInt(req.query.offset as string, 10) : undefined,
  };

  try {
    const result = await appointmentService.listAppointments(filters);
    res.json({
      success: true,
      data: result.appointments,
      meta: {
        total: result.total,
        limit: result.limit,
        offset: result.offset,
      },
    });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
}

/**
 * GET /api/v1/appointments/:id
 * Obtener cita por ID
 */
export async function getAppointmentByIdController(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  const appointmentService: AppointmentService = req.app.locals.appointmentService;
  const { id } = req.params;

  if (!id) {
    res.status(400).json({ error: 'ID de cita es requerido' });
    return;
  }

  try {
    const result = await appointmentService.getAppointmentById(id);
    if (result.error) {
      res.status(404).json({ error: result.error });
      return;
    }
    res.json({ success: true, data: result.appointment });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
}

/**
 * POST /api/v1/appointments
 * Crear una nueva cita
 */
export async function createAppointmentController(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  const appointmentService: AppointmentService = req.app.locals.appointmentService;
  const input: any = req.body;

  try {
    const result = await appointmentService.createAppointment(input);
    if (result.error) {
      res.status(400).json({ error: result.error });
      return;
    }
    res.status(201).json({ success: true, data: result.appointment });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
}

/**
 * PUT /api/v1/appointments/:id
 * Actualizar una cita existente
 */
export async function updateAppointmentController(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  const appointmentService: AppointmentService = req.app.locals.appointmentService;
  const { id } = req.params;
  const input: any = req.body;

  if (!id) {
    res.status(400).json({ error: 'ID de cita es requerido' });
    return;
  }

  try {
    const result = await appointmentService.updateAppointment(id, input);
    if (result.error) {
      res.status(400).json({ error: result.error });
      return;
    }
    res.json({ success: true, data: result.appointment });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
}

/**
 * POST /api/v1/appointments/:id/confirm
 * Confirmar una cita
 */
export async function confirmAppointmentController(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  const appointmentService: AppointmentService = req.app.locals.appointmentService;
  const { id } = req.params;

  if (!id) {
    res.status(400).json({ error: 'ID de cita es requerido' });
    return;
  }

  try {
    const result = await appointmentService.confirmAppointment(id);
    if (result.error) {
      res.status(400).json({ error: result.error });
      return;
    }
    res.json({ success: true, data: result.appointment });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
}

/**
 * POST /api/v1/appointments/:id/cancel
 * Cancelar una cita
 */
export async function cancelAppointmentController(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  const appointmentService: AppointmentService = req.app.locals.appointmentService;
  const { id } = req.params;
  const { cancelled_by, reason }: { cancelled_by?: string; reason?: string } = req.body;

  if (!id) {
    res.status(400).json({ error: 'ID de cita es requerido' });
    return;
  }

  try {
    const result = await appointmentService.cancelAppointment(
      id,
      cancelled_by === 'patient' ? 'patient' : 'doctor',
      reason
    );
    if (result.error) {
      res.status(400).json({ error: result.error });
      return;
    }
    res.json({ success: true, data: result.appointment });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
}

/**
 * POST /api/v1/appointments/:id/complete
 * Marcar cita como completada
 */
export async function completeAppointmentController(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  const appointmentService: AppointmentService = req.app.locals.appointmentService;
  const { id } = req.params;

  if (!id) {
    res.status(400).json({ error: 'ID de cita es requerido' });
    return;
  }

  try {
    const result = await appointmentService.completeAppointment(id);
    if (result.error) {
      res.status(400).json({ error: result.error });
      return;
    }
    res.json({ success: true, data: result.appointment });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
}