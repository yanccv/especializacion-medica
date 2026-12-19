/**
 * Controlador de tipos de receta
 * Medical-System — Consultorio Médico Especializado (Venezuela)
 */

import { Request, Response } from 'express';
import { PrescriptionTypeService } from './prescription-types.service';

export interface AuthenticatedRequest extends Request {
  user?: {
    id: string;
    email: string;
    role_id: string;
    role_name: string;
    permissions: string[];
  };
}

export async function listPrescriptionTypesController(req: AuthenticatedRequest, res: Response): Promise<void> {
  const service: PrescriptionTypeService = req.app.locals.prescriptionTypeService;
  try {
    const types = await service.list(req.query.includeInactive === 'true');
    res.json({ success: true, data: { types } });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
}

export async function getPrescriptionTypeByIdController(req: AuthenticatedRequest, res: Response): Promise<void> {
  const service: PrescriptionTypeService = req.app.locals.prescriptionTypeService;
  const result = await service.getById(req.params.id);
  if (result.error || !result.type) {
    const status = /inválido/i.test(result.error || '') ? 400 : 404;
    res.status(status).json({ error: result.error || 'Tipo de receta no encontrado' });
    return;
  }
  res.json({ success: true, data: result.type });
}

export async function getPrescriptionTypeByCodeController(req: AuthenticatedRequest, res: Response): Promise<void> {
  const service: PrescriptionTypeService = req.app.locals.prescriptionTypeService;
  const result = await service.getByCode(req.params.code);
  if (result.error || !result.type) {
    const status = /requerido/i.test(result.error || '') ? 400 : 404;
    res.status(status).json({ error: result.error || 'Tipo de receta no encontrado' });
    return;
  }
  res.json({ success: true, data: result.type });
}
