/**
 * Controlador HTTP de servicios médicos
 * Medical-System — Consultorio Médico Especializado (Venezuela)
 */

import { Response } from 'express';
import { AuthenticatedRequest } from '../auth/auth.controller';
import { recordAudit } from '../admin/audit.helper';
import { MedicalServiceService } from './medical-services.service';

export async function listMedicalServicesController(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  const service: MedicalServiceService = req.app.locals.medicalServiceService;
  try {
    const result = await service.list({
      doctor_id: req.query.doctor_id as string | undefined,
      search: req.query.search as string | undefined,
      includeInactive: req.query.include_inactive === 'true',
      limit: req.query.limit ? parseInt(req.query.limit as string, 10) : undefined,
      offset: req.query.offset ? parseInt(req.query.offset as string, 10) : undefined,
    });
    if (result.error) {
      res.status(400).json({ error: result.error });
      return;
    }
    res.json({ success: true, data: result.services, meta: { total: result.total } });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
}

export async function getMedicalServiceByIdController(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  const service: MedicalServiceService = req.app.locals.medicalServiceService;
  try {
    const result = await service.getById(req.params.id);
    if (result.error) {
      res.status(404).json({ error: result.error });
      return;
    }
    res.json({ success: true, data: result.service });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
}

export async function createMedicalServiceController(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  const service: MedicalServiceService = req.app.locals.medicalServiceService;
  try {
    const result = await service.create(req.body);
    if (result.error) {
      res.status(400).json({ error: result.error });
      return;
    }
    await recordAudit(req, {
      action: 'CREATE',
      tableName: 'medical_services',
      recordId: result.service?.id,
      newValues: result.service,
    });
    res.status(201).json({ success: true, data: result.service });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
}

export async function updateMedicalServiceController(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  const service: MedicalServiceService = req.app.locals.medicalServiceService;
  try {
    const result = await service.update(req.params.id, req.body);
    if (result.error) {
      res.status(404).json({ error: result.error });
      return;
    }
    await recordAudit(req, {
      action: 'UPDATE',
      tableName: 'medical_services',
      recordId: req.params.id,
      newValues: req.body,
    });
    res.json({ success: true, data: result.service });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
}

export async function deleteMedicalServiceController(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  const service: MedicalServiceService = req.app.locals.medicalServiceService;
  try {
    const result = await service.delete(req.params.id);
    if (!result.success) {
      res.status(404).json({ error: result.error });
      return;
    }
    await recordAudit(req, {
      action: 'DELETE',
      tableName: 'medical_services',
      recordId: req.params.id,
    });
    res.json({ success: true, message: 'Servicio médico eliminado correctamente' });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
}
