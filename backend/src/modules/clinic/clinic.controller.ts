/**
 * Controlador de configuración del consultorio
 * Medical-System — Consultorio Médico Especializado (Venezuela)
 * 
 * Principio SRP: Solo maneja la entrada/salida HTTP. Delega la lógica al servicio.
 */

import { Request, Response } from 'express';
import {
  ClinicConfigService,
} from './clinic.service';
import { Client } from 'pg';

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
 * GET /api/v1/clinic/config
 * Obtener la configuración activa del consultorio
 */
export async function getConfigController(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  const clinicService: ClinicConfigService = req.app.locals.clinicService;

  try {
    const result = await clinicService.getActiveConfig();
    if (result.error) {
      res.status(404).json({ error: result.error });
      return;
    }
    res.json({ success: true, data: result.config });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
}

/**
 * GET /api/v1/clinic/config/:id
 * Obtener configuración por ID
 */
export async function getConfigByIdController(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  const clinicService: ClinicConfigService = req.app.locals.clinicService;
  const { id } = req.params;

  if (!id) {
    res.status(400).json({ error: 'ID de consultorio es requerido' });
    return;
  }

  try {
    const result = await clinicService.getConfigById(id);
    if (result.error) {
      res.status(404).json({ error: result.error });
      return;
    }
    res.json({ success: true, data: result.config });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
}

/**
 * POST /api/v1/clinic/config
 * Crear configuración del consultorio
 */
export async function createConfigController(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  const clinicService: ClinicConfigService = req.app.locals.clinicService;
  const input: any = req.body;

  try {
    const result = await clinicService.createConfig(input);
    if (result.error) {
      res.status(400).json({ error: result.error });
      return;
    }
    res.status(201).json({ success: true, data: result.config });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
}

/**
 * PUT /api/v1/clinic/config/:id
 * Actualizar configuración del consultorio
 */
export async function updateConfigController(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  const clinicService: ClinicConfigService = req.app.locals.clinicService;
  const { id } = req.params;
  const input: any = req.body;

  if (!id) {
    res.status(400).json({ error: 'ID de consultorio es requerido' });
    return;
  }

  try {
    const result = await clinicService.updateConfig(id, input);
    if (result.error) {
      res.status(400).json({ error: result.error });
      return;
    }
    res.json({ success: true, data: result.config });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
}

/**
 * DELETE /api/v1/clinic/config/:id
 * Desactivar configuración del consultorio (soft delete)
 */
export async function deactivateConfigController(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  const clinicService: ClinicConfigService = req.app.locals.clinicService;
  const { id } = req.params;

  if (!id) {
    res.status(400).json({ error: 'ID de consultorio es requerido' });
    return;
  }

  try {
    const result = await clinicService.deactivateConfig(id);
    if (!result.success) {
      res.status(400).json({ error: result.error });
      return;
    }
    res.json({ success: true, message: 'Configuración desactivada correctamente' });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
}