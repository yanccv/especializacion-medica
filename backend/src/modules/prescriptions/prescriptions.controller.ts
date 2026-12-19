/**
 * Controlador de recetas
 * Medical-System — Consultorio Médico Especializado (Venezuela)
 */

import { Request, Response } from 'express';
import { recordAudit } from '../admin/audit.helper';
import { PrescriptionService } from './prescriptions.service';

export interface AuthenticatedRequest extends Request {
  user?: {
    id: string;
    email: string;
    role_id: string;
    role_name: string;
    permissions: string[];
  };
}

export async function listPrescriptionsController(req: AuthenticatedRequest, res: Response): Promise<void> {
  const service: PrescriptionService = req.app.locals.prescriptionService;
  try {
    const result = await service.list({
      patient_id: req.query.patient_id as string | undefined,
      consultation_id: req.query.consultation_id as string | undefined,
      limit: req.query.limit ? parseInt(req.query.limit as string, 10) : undefined,
      offset: req.query.offset ? parseInt(req.query.offset as string, 10) : undefined,
    });
    res.json({ success: true, data: result });
  } catch (error: any) {
    res.status(400).json({ error: error.message });
  }
}

export async function getPrescriptionByIdController(req: AuthenticatedRequest, res: Response): Promise<void> {
  const service: PrescriptionService = req.app.locals.prescriptionService;
  const result = await service.getById(req.params.id);
  if (result.error || !result.prescription) {
    const status = /inválido/i.test(result.error || '') ? 400 : 404;
    res.status(status).json({ error: result.error || 'Receta no encontrada' });
    return;
  }
  res.json({ success: true, data: result.prescription });
}

export async function createPrescriptionController(req: AuthenticatedRequest, res: Response): Promise<void> {
  const service: PrescriptionService = req.app.locals.prescriptionService;
  try {
    const result = await service.create({
      ...(req.body || {}),
      doctor_id: (req.body?.doctor_id as string) || req.user?.id,
    });
    if (result.error || !result.prescription) {
      res.status(400).json({
        error: result.error || 'No se pudo crear la receta',
        alerts: result.alerts || [],
      });
      return;
    }
    await recordAudit(req, {
      action: 'CREATE',
      tableName: 'prescriptions',
      recordId: result.prescription.id,
      newValues: {
        patient_id: result.prescription.patient_id,
        prescription_type_id: result.prescription.prescription_type_id,
        items: result.prescription.items.length,
        alerts: (result.alerts || []).map((alert) => alert.type),
      },
    });
    res.status(201).json({ success: true, data: result.prescription, alerts: result.alerts || [] });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
}

export async function renewPrescriptionController(req: AuthenticatedRequest, res: Response): Promise<void> {
  const service: PrescriptionService = req.app.locals.prescriptionService;
  try {
    const result = await service.renew(req.params.id);
    if (result.error || !result.prescription) {
      const error = result.error || 'No se pudo renovar la receta';
      const status = /inválido/i.test(error) ? 400 : /límite|no permite/i.test(error) ? 409 : 404;
      res.status(status).json({ error });
      return;
    }
    await recordAudit(req, {
      action: 'RENEW',
      tableName: 'prescriptions',
      recordId: result.prescription.id,
      newValues: {
        renewal_count: result.prescription.renewal_count,
        max_renewals: result.prescription.max_renewals,
        prescription_number: result.prescription.prescription_number,
      },
    });
    res.json({ success: true, data: result.prescription });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
}
