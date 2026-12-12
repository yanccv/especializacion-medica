/**
 * Controlador de consultas clínicas
 * Medical-System — Consultorio Médico Especializado (Venezuela)
 * 
 * Principio SRP: Solo maneja entrada/salida HTTP. Delega la lógica al servicio.
 */

import { Request, Response } from 'express';
import { ConsultationService } from './consultations.service';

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
 * GET /api/v1/consultations
 * Listar consultas con filtros y paginación
 */
export async function listConsultationsController(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  const consultationService: ConsultationService =
    req.app.locals.consultationService;

  const filters: any = {
    patient_id: req.query.patient_id as string,
    doctor_id: req.query.doctor_id as string,
    specialty_id: req.query.specialty_id as string,
    signed: req.query.signed
      ? req.query.signed === 'true'
      : undefined,
    date_from: req.query.date_from as string,
    date_to: req.query.date_to as string,
    limit: req.query.limit ? parseInt(req.query.limit as string, 10) : undefined,
    offset: req.query.offset ? parseInt(req.query.offset as string, 10) : undefined,
  };

  try {
    const result = await consultationService.listConsultations(filters);
    res.json({
      success: true,
      data: result.consultations,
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
 * GET /api/v1/consultations/:id
 * Obtener consulta por ID
 */
export async function getConsultationByIdController(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  const consultationService: ConsultationService =
    req.app.locals.consultationService;
  const { id } = req.params;

  if (!id) {
    res.status(400).json({ error: 'ID de consulta es requerido' });
    return;
  }

  try {
    const result = await consultationService.getConsultationById(id);
    if (result.error) {
      res.status(404).json({ error: result.error });
      return;
    }
    res.json({ success: true, data: result.consultation });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
}

/**
 * GET /api/v1/consultations/appointment/:appointmentId
 * Obtener consulta por ID de cita
 */
export async function getConsultationByAppointmentController(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  const consultationService: ConsultationService =
    req.app.locals.consultationService;
  const { appointmentId } = req.params;

  if (!appointmentId) {
    res.status(400).json({ error: 'ID de cita es requerido' });
    return;
  }

  try {
    const result = await consultationService.getConsultationByAppointmentId(
      appointmentId
    );
    if (result.error) {
      res.status(404).json({ error: result.error });
      return;
    }
    res.json({ success: true, data: result.consultation });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
}

/**
 * POST /api/v1/consultations
 * Crear una nueva consulta clínica
 */
export async function createConsultationController(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  const consultationService: ConsultationService =
    req.app.locals.consultationService;
  const input: any = req.body;

  try {
    const result = await consultationService.createConsultation(input);
    if (result.error) {
      res.status(400).json({ error: result.error });
      return;
    }
    res.status(201).json({ success: true, data: result.consultation });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
}

/**
 * PUT /api/v1/consultations/:id
 * Actualizar una consulta existente (solo si no está firmada)
 */
export async function updateConsultationController(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  const consultationService: ConsultationService =
    req.app.locals.consultationService;
  const { id } = req.params;
  const input: any = req.body;

  if (!id) {
    res.status(400).json({ error: 'ID de consulta es requerido' });
    return;
  }

  try {
    const result = await consultationService.updateConsultation(id, input);
    if (result.error) {
      res.status(400).json({ error: result.error });
      return;
    }
    res.json({ success: true, data: result.consultation });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
}

/**
 * POST /api/v1/consultations/:id/sign
 * Firmar consulta digitalmente
 */
export async function signConsultationController(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  const consultationService: ConsultationService =
    req.app.locals.consultationService;
  const { id } = req.params;
  const { digital_signature_hash }: {
    digital_signature_hash?: string;
  } = req.body;

  if (!id) {
    res.status(400).json({ error: 'ID de consulta es requerido' });
    return;
  }

  if (!digital_signature_hash) {
    res.status(400).json({ error: 'Hash de firma digital es requerido' });
    return;
  }

  try {
    const result = await consultationService.signConsultation(
      id,
      digital_signature_hash
    );
    if (result.error) {
      res.status(400).json({ error: result.error });
      return;
    }
    res.json({ success: true, data: result.consultation });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
}

/**
 * POST /api/v1/consultations/:id/diagnoses
 * Agregar diagnóstico CIE-10 a una consulta
 */
export async function addDiagnosisController(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  const consultationService: ConsultationService =
    req.app.locals.consultationService;
  const { id } = req.params;
  const { icd10_code, is_primary, notes }: {
    icd10_code?: string;
    is_primary?: boolean;
    notes?: string;
  } = req.body;

  if (!id) {
    res.status(400).json({ error: 'ID de consulta es requerido' });
    return;
  }

  if (!icd10_code) {
    res.status(400).json({ error: 'Código CIE-10 es requerido' });
    return;
  }

  try {
    const result = await consultationService.addDiagnosis({
      consultation_id: id,
      icd10_code,
      is_primary,
      notes,
    });
    if (result.error) {
      res.status(400).json({ error: result.error });
      return;
    }
    res.status(201).json({ success: true, data: result.diagnosis });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
}

/**
 * GET /api/v1/consultations/:id/diagnoses
 * Obtener diagnósticos de una consulta
 */
export async function getDiagnosesController(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  const consultationService: ConsultationService =
    req.app.locals.consultationService;
  const { id } = req.params;

  if (!id) {
    res.status(400).json({ error: 'ID de consulta es requerido' });
    return;
  }

  try {
    const result = await consultationService.getDiagnoses(id);
    if (result.error) {
      res.status(500).json({ error: result.error });
      return;
    }
    res.json({ success: true, data: result.diagnoses });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
}