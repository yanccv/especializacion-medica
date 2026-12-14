/**
 * Controlador de pacientes
 * Medical-System — Consultorio Médico Especializado (Venezuela)
 * 
 * Principio SRP: Solo maneja entrada/salida HTTP. Delega la lógica al servicio.
 */

import { Request, Response } from 'express';
import { PatientService } from './patients.service';
import { recordAudit } from '../admin/audit.helper';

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
 * GET /api/v1/patients
 * Listar pacientes con filtros y paginación
 */
export async function listPatientsController(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  const patientService: PatientService = req.app.locals.patientService;

  const filters: any = {
    cedula: req.query.cedula as string,
    name: req.query.name as string,
    email: req.query.email as string,
    phone: req.query.phone as string,
    whatsapp: req.query.whatsapp as string,
    limit: req.query.limit ? parseInt(req.query.limit as string, 10) : undefined,
    offset: req.query.offset ? parseInt(req.query.offset as string, 10) : undefined,
  };

  try {
    const result = await patientService.listPatients(filters);
    res.json({
      success: true,
      data: result.patients,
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
 * GET /api/v1/patients/:id
 * Obtener paciente por ID
 */
export async function getPatientByIdController(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  const patientService: PatientService = req.app.locals.patientService;
  const { id } = req.params;

  if (!id) {
    res.status(400).json({ error: 'ID de paciente es requerido' });
    return;
  }

  try {
    const result = await patientService.getPatientById(id);
    if (result.error) {
      res.status(404).json({ error: result.error });
      return;
    }
    res.json({ success: true, data: result.patient });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
}

/**
 * GET /api/v1/patients/cedula/:cedulaType/:cedulaNumber
 * Obtener paciente por cédula venezolana
 */
export async function getPatientByCedulaController(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  const patientService: PatientService = req.app.locals.patientService;
  const { cedulaType, cedulaNumber } = req.params;

  if (!cedulaType || !cedulaNumber) {
    res.status(400).json({ error: 'Tipo y número de cédula son requeridos' });
    return;
  }

  try {
    const result = await patientService.getPatientByCedula(
      cedulaType,
      cedulaNumber
    );
    if (result.error) {
      res.status(404).json({ error: result.error });
      return;
    }
    res.json({ success: true, data: result.patient });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
}

/**
 * POST /api/v1/patients
 * Crear un nuevo paciente
 */
export async function createPatientController(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  const patientService: PatientService = req.app.locals.patientService;
  const input: any = req.body;

  // Inyectar created_by desde el usuario autenticado si existe
  if (req.user) {
    input.created_by = req.user.id;
  }

  try {
    const result = await patientService.createPatient(input);
    if (result.error) {
      res.status(400).json({ error: result.error });
      return;
    }
    await recordAudit(req, {
      action: 'CREATE',
      tableName: 'patients',
      recordId: result.patient?.id,
      newValues: {
        cedula: result.patient?.cedula,
        full_name: result.patient?.full_name,
      },
    });
    res.status(201).json({ success: true, data: result.patient });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
}

/**
 * PUT /api/v1/patients/:id
 * Actualizar un paciente existente
 */
export async function updatePatientController(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  const patientService: PatientService = req.app.locals.patientService;
  const { id } = req.params;
  const input: any = req.body;

  if (!id) {
    res.status(400).json({ error: 'ID de paciente es requerido' });
    return;
  }

  try {
    const result = await patientService.updatePatient(id, input);
    if (result.error) {
      res.status(400).json({ error: result.error });
      return;
    }
    await recordAudit(req, {
      action: 'UPDATE',
      tableName: 'patients',
      recordId: id,
      newValues: input,
    });
    res.json({ success: true, data: result.patient });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
}

/**
 * DELETE /api/v1/patients/:id
 * Desactivar paciente (soft delete)
 */
export async function deactivatePatientController(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  const patientService: PatientService = req.app.locals.patientService;
  const { id } = req.params;

  if (!id) {
    res.status(400).json({ error: 'ID de paciente es requerido' });
    return;
  }

  try {
    const result = await patientService.deactivatePatient(id);
    if (!result.success) {
      res.status(400).json({ error: result.error });
      return;
    }
    await recordAudit(req, {
      action: 'DEACTIVATE',
      tableName: 'patients',
      recordId: id,
    });
    res.json({
      success: true,
      message: 'Paciente desactivado correctamente',
    });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
}