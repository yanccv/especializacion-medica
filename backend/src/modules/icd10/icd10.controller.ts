/**
 * Controlador ICD-10
 * Medical-System — Consultorio Médico Especializado (Venezuela)
 */

import { Request, Response } from 'express';
import { Icd10Service } from './icd10.service';

export interface AuthenticatedRequest extends Request {
  user?: {
    id: string;
    email: string;
    role_id: string;
    role_name: string;
    permissions: string[];
  };
}

export async function listIcd10Controller(req: AuthenticatedRequest, res: Response): Promise<void> {
  const service: Icd10Service = req.app.locals.icd10Service;
  try {
    const result = await service.list({
      search: req.query.search as string | undefined,
      limit: req.query.limit ? parseInt(req.query.limit as string, 10) : undefined,
      offset: req.query.offset ? parseInt(req.query.offset as string, 10) : undefined,
    });
    res.json({ success: true, data: result });
  } catch (error: any) {
    res.status(400).json({ error: error.message });
  }
}

export async function getIcd10ByCodeController(req: AuthenticatedRequest, res: Response): Promise<void> {
  const service: Icd10Service = req.app.locals.icd10Service;
  const { code } = req.params;
  try {
    const result = await service.getByCode(code);
    if (result.error || !result.code) {
      res.status(404).json({ error: result.error || 'Código CIE-10 no encontrado' });
      return;
    }
    res.json({ success: true, data: result.code });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
}

export async function getFrequentIcd10Controller(req: AuthenticatedRequest, res: Response): Promise<void> {
  const service: Icd10Service = req.app.locals.icd10Service;
  const raw = (req.query.codes as string | undefined) || '';
  const codes = raw.split(',').map((c) => c.trim()).filter(Boolean);
  try {
    const result = await service.getFrequent(codes);
    res.json({ success: true, data: result });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
}
