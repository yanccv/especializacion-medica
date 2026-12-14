/**
 * Controlador de plantillas BASE por especialidad
 * Medical-System — Consultorio Médico Especializado (Venezuela)
 *
 * Principio SRP: solo entrada/salida HTTP.
 */

import { Request, Response } from 'express';
import { SpecialtyTemplateService } from './specialty-templates.service';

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
 * GET /api/v1/specialties/:id/base-templates
 * Listar plantillas base del sistema para una especialidad
 */
export async function listBaseTemplatesController(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  const service: SpecialtyTemplateService = req.app.locals.specialtyTemplateService;
  const { id } = req.params;

  try {
    const result = await service.listBaseTemplates(id);
    if (result.error) {
      const status = /inválido/i.test(result.error) ? 400 : 404;
      res.status(status).json({ error: result.error });
      return;
    }
    res.json({ success: true, data: { templates: result.templates } });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
}
