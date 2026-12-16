/**
 * Controlador de plantillas personalizadas del consultorio
 * Medical-System — Consultorio Médico Especializado (Venezuela)
 *
 * Principio SRP: solo entrada/salida HTTP.
 */

import { Request, Response } from 'express';
import { ClinicTemplateService } from './clinic-templates.service';

export interface AuthenticatedRequest extends Request {
  user?: {
    id: string;
    email: string;
    role_id: string;
    role_name: string;
    permissions: string[];
    clinic_config_id?: string;
  };
}

function clinicId(req: AuthenticatedRequest): string | undefined {
  return req.user?.clinic_config_id;
}

function sendError(res: Response, error: string): void {
  const status = /inválido|requerido|campo|cambios/i.test(error)
    ? 400
    : /no encontrada/i.test(error)
    ? 404
    : /en uso/i.test(error)
    ? 409
    : 500;
  res.status(status).json({ error });
}

/** POST /api/v1/clinic/consultation-templates */
export async function createClinicTemplateController(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  const service: ClinicTemplateService = req.app.locals.clinicTemplateService;
  const clinicConfigId = clinicId(req);
  if (!clinicConfigId) {
    res.status(403).json({ error: 'Usuario sin consultorio asignado' });
    return;
  }

  const { specialty_id, base_template_id, template_name, fields } = req.body || {};
  try {
    const result = await service.create({
      clinic_config_id: clinicConfigId,
      specialty_id,
      base_template_id,
      template_name,
      fields,
      created_by: req.user?.id,
    });
    if (result.error) {
      sendError(res, result.error);
      return;
    }
    res.status(201).json({ success: true, data: result.template });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
}

/** GET /api/v1/clinic/consultation-templates */
export async function listClinicTemplatesController(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  const service: ClinicTemplateService = req.app.locals.clinicTemplateService;
  const clinicConfigId = clinicId(req);
  if (!clinicConfigId) {
    res.status(403).json({ error: 'Usuario sin consultorio asignado' });
    return;
  }

  try {
    const result = await service.listByClinic(clinicConfigId);
    if (result.error) {
      sendError(res, result.error);
      return;
    }
    res.json({ success: true, data: { templates: result.templates } });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
}

/** GET /api/v1/clinic/consultation-templates/:id */
export async function getClinicTemplateController(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  const service: ClinicTemplateService = req.app.locals.clinicTemplateService;
  try {
    const result = await service.getById(req.params.id, clinicId(req));
    if (result.error || !result.template) {
      sendError(res, result.error || 'Plantilla no encontrada');
      return;
    }
    res.json({ success: true, data: result.template });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
}

/** PUT /api/v1/clinic/consultation-templates/:id */
export async function updateClinicTemplateController(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  const service: ClinicTemplateService = req.app.locals.clinicTemplateService;
  const { specialty_id, template_name, fields } = req.body || {};
  try {
    const result = await service.update(
      req.params.id,
      { specialty_id, template_name, fields },
      clinicId(req)
    );
    if (result.error || !result.template) {
      sendError(res, result.error || 'Plantilla no encontrada');
      return;
    }
    res.json({ success: true, data: result.template });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
}

/** POST /api/v1/clinic/consultation-templates/:id/activate */
export async function activateClinicTemplateController(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  const service: ClinicTemplateService = req.app.locals.clinicTemplateService;
  const clinicConfigId = clinicId(req);
  if (!clinicConfigId) {
    res.status(403).json({ error: 'Usuario sin consultorio asignado' });
    return;
  }

  try {
    const result = await service.activate(req.params.id, clinicConfigId);
    if (result.error) {
      sendError(res, result.error);
      return;
    }
    res.json({ success: true, message: 'Plantilla activada correctamente' });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
}

/** DELETE /api/v1/clinic/consultation-templates/:id */
export async function deleteClinicTemplateController(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  const service: ClinicTemplateService = req.app.locals.clinicTemplateService;
  try {
    const result = await service.remove(req.params.id, clinicId(req));
    if (result.error) {
      sendError(res, result.error);
      return;
    }
    res.json({ success: true, message: 'Plantilla eliminada correctamente' });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
}
