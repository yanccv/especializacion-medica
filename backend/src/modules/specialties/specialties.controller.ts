/**
 * Controlador del catálogo de especialidades
 * Medical-System — Consultorio Médico Especializado (Venezuela)
 *
 * Principio SRP: solo maneja entrada/salida HTTP. Delega al servicio.
 */

import { Request, Response } from 'express';
import { SpecialtyService } from './specialties.service';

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
 * GET /api/v1/specialties
 * Listar catálogo de especialidades (activas por defecto)
 */
export async function listSpecialtiesController(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  const specialtyService: SpecialtyService = req.app.locals.specialtyService;

  try {
    const result = await specialtyService.listSpecialties({
      search: req.query.search as string | undefined,
      includeInactive: req.query.includeInactive === 'true',
      limit: req.query.limit ? parseInt(req.query.limit as string, 10) : undefined,
      offset: req.query.offset ? parseInt(req.query.offset as string, 10) : undefined,
    });

    res.json({ success: true, data: result });
  } catch (error: any) {
    res.status(400).json({ error: error.message });
  }
}

/**
 * GET /api/v1/specialties/:id
 * Obtener especialidad por ID
 */
export async function getSpecialtyByIdController(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  const specialtyService: SpecialtyService = req.app.locals.specialtyService;
  const { id } = req.params;

  if (!id) {
    res.status(400).json({ error: 'ID de especialidad es requerido' });
    return;
  }

  try {
    const result = await specialtyService.getSpecialtyById(id);
    if (result.error || !result.specialty) {
      const status = /inválido/i.test(result.error || '') ? 400 : 404;
      res.status(status).json({ error: result.error || 'Especialidad no encontrada' });
      return;
    }
    res.json({ success: true, data: result.specialty });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
}

/**
 * GET /api/v1/specialties/code/:code
 * Obtener especialidad por código (MG, CAR, PED...)
 */
export async function getSpecialtyByCodeController(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  const specialtyService: SpecialtyService = req.app.locals.specialtyService;
  const { code } = req.params;

  if (!code) {
    res.status(400).json({ error: 'Código de especialidad es requerido' });
    return;
  }

  try {
    const result = await specialtyService.getSpecialtyByCode(code);
    if (result.error || !result.specialty) {
      res.status(404).json({ error: result.error || 'Especialidad no encontrada' });
      return;
    }
    res.json({ success: true, data: result.specialty });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
}
