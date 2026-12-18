/**
 * Controlador de medicamentos
 * Medical-System — Consultorio Médico Especializado (Venezuela)
 */

import { Request, Response } from 'express';
import { recordAudit } from '../admin/audit.helper';
import { MedicationService } from './medications.service';

export interface AuthenticatedRequest extends Request {
  user?: {
    id: string;
    email: string;
    role_id: string;
    role_name: string;
    permissions: string[];
  };
}

export async function listMedicationsController(req: AuthenticatedRequest, res: Response): Promise<void> {
  const service: MedicationService = req.app.locals.medicationService;
  try {
    const result = await service.list({
      search: req.query.search as string | undefined,
      controlled: req.query.controlled === undefined ? undefined : req.query.controlled === 'true',
      includeInactive: req.query.includeInactive === 'true',
      limit: req.query.limit ? parseInt(req.query.limit as string, 10) : undefined,
      offset: req.query.offset ? parseInt(req.query.offset as string, 10) : undefined,
    });
    res.json({ success: true, data: result });
  } catch (error: any) {
    res.status(400).json({ error: error.message });
  }
}

export async function getMedicationByIdController(req: AuthenticatedRequest, res: Response): Promise<void> {
  const service: MedicationService = req.app.locals.medicationService;
  try {
    const result = await service.getById(req.params.id);
    if (result.error || !result.medication) {
      const status = /inválido/i.test(result.error || '') ? 400 : 404;
      res.status(status).json({ error: result.error || 'Medicamento no encontrado' });
      return;
    }
    res.json({ success: true, data: result.medication });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
}

export async function createMedicationController(req: AuthenticatedRequest, res: Response): Promise<void> {
  const service: MedicationService = req.app.locals.medicationService;
  try {
    const result = await service.create(req.body || {});
    if (result.error || !result.medication) {
      res.status(400).json({ error: result.error || 'No se pudo crear el medicamento' });
      return;
    }
    res.status(201).json({ success: true, data: result.medication });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
}

export async function updateMedicationController(req: AuthenticatedRequest, res: Response): Promise<void> {
  const service: MedicationService = req.app.locals.medicationService;
  try {
    const result = await service.update(req.params.id, req.body || {});
    if (result.error || !result.medication) {
      const status = /no encontrado/i.test(result.error || '') ? 404 : 400;
      res.status(status).json({ error: result.error || 'No se pudo actualizar el medicamento' });
      return;
    }
    res.json({ success: true, data: result.medication });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
}

/**
 * DELETE /api/v1/medications/:id
 * Borrado lógico: marca el medicamento como inactivo sin eliminar la fila.
 */
export async function deleteMedicationController(req: AuthenticatedRequest, res: Response): Promise<void> {
  const service: MedicationService = req.app.locals.medicationService;
  try {
    const result = await service.delete(req.params.id);
    if (result.error || !result.medication) {
      const status = /no encontrado/i.test(result.error || '') ? 404 : 400;
      res.status(status).json({ error: result.error || 'No se pudo dar de baja el medicamento' });
      return;
    }
    await recordAudit(req, {
      action: 'DEACTIVATE',
      tableName: 'medications',
      recordId: result.medication.id,
      oldValues: { is_active: true },
      newValues: { is_active: false },
    });
    res.json({ success: true, data: result.medication });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
}
