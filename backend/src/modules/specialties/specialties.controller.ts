/**
 * Controlador del catálogo de especialidades
 * Medical-System — Consultorio Médico Especializado (Venezuela)
 *
 * Principio SRP: solo maneja entrada/salida HTTP. Delega al servicio.
 */

import { Request, Response } from 'express';
import { SpecialtyService } from './specialties.service';
import { Icd10Service } from '../icd10/icd10.service';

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

/**
 * GET /api/v1/specialties/:id/icd10-frequent
 * Resuelve los códigos CIE-10 frecuentes configurados para la especialidad.
 */
export async function getSpecialtyFrequentIcd10Controller(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  const specialtyService: SpecialtyService = req.app.locals.specialtyService;
  const icd10Service: Icd10Service = req.app.locals.icd10Service;
  const { id } = req.params;

  try {
    const result = await specialtyService.getSpecialtyById(id);
    if (result.error || !result.specialty) {
      const status = /inválido/i.test(result.error || '') ? 400 : 404;
      res.status(status).json({ error: result.error || 'Especialidad no encontrada' });
      return;
    }

    const codes = result.specialty.config?.icd10_frequent ?? [];
    const resolved = await icd10Service.getFrequent(codes);
    res.json({
      success: true,
      data: {
        specialty_id: result.specialty.id,
        codes: resolved.codes,
        configured_codes: codes,
      },
    });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
}


/**
 * POST /api/v1/specialties
 * Crear especialidad (admin)
 */
export async function createSpecialtyController(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  const specialtyService: SpecialtyService = req.app.locals.specialtyService;
  try {
    const result = await specialtyService.createSpecialty(req.body || {});
    if (result.error || !result.specialty) {
      const status = /ya existe/i.test(result.error || '') ? 409 : 400;
      res.status(status).json({ error: result.error || 'No se pudo crear la especialidad' });
      return;
    }
    res.status(201).json({ success: true, data: result.specialty });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
}

/**
 * PUT /api/v1/specialties/:id
 * Actualizar especialidad (admin)
 */
export async function updateSpecialtyController(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  const specialtyService: SpecialtyService = req.app.locals.specialtyService;
  const { id } = req.params;
  try {
    const result = await specialtyService.updateSpecialty(id, req.body || {});
    if (result.error || !result.specialty) {
      const status = /no encontrada/i.test(result.error || '')
        ? 404
        : /ya existe/i.test(result.error || '')
        ? 409
        : 400;
      res.status(status).json({ error: result.error || 'No se pudo actualizar la especialidad' });
      return;
    }
    res.json({ success: true, data: result.specialty });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
}
