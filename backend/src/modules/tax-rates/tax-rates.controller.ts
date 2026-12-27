/**
 * Controlador HTTP de tasas IVA/ISLR
 * Medical-System — Consultorio Médico Especializado (Venezuela)
 */

import { Response } from 'express';
import { AuthenticatedRequest } from '../auth/auth.controller';
import { recordAudit } from '../admin/audit.helper';
import { TaxRateService } from './tax-rates.service';
import { TaxRateType } from './tax-rates.types';

export async function listTaxRatesController(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  const service: TaxRateService = req.app.locals.taxRateService;
  try {
    const result = await service.list({
      tax_type: req.query.tax_type as TaxRateType | undefined,
      active_only: req.query.active_only === 'true',
      limit: req.query.limit ? parseInt(req.query.limit as string, 10) : undefined,
      offset: req.query.offset ? parseInt(req.query.offset as string, 10) : undefined,
    });
    if (result.error) {
      res.status(400).json({ error: result.error });
      return;
    }
    res.json({ success: true, data: result.tax_rates, meta: { total: result.total } });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
}

export async function getActiveTaxRateController(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  const service: TaxRateService = req.app.locals.taxRateService;
  const taxType = String(req.query.tax_type ?? 'IVA').toUpperCase();
  if (taxType !== 'IVA' && taxType !== 'ISLR') {
    res.status(400).json({ error: 'Tipo de impuesto no válido. Use IVA o ISLR' });
    return;
  }
  try {
    const result = await service.getActive(taxType as TaxRateType);
    if (result.error) {
      res.status(400).json({ error: result.error });
      return;
    }
    res.json({ success: true, data: result.tax_rate ?? null });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
}

export async function createTaxRateController(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  const service: TaxRateService = req.app.locals.taxRateService;
  try {
    const result = await service.create(req.body);
    if (result.error) {
      res.status(400).json({ error: result.error });
      return;
    }
    await recordAudit(req, {
      action: 'CREATE',
      tableName: 'tax_rates',
      recordId: result.tax_rate?.id,
      newValues: result.tax_rate,
    });
    res.status(201).json({ success: true, data: result.tax_rate });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
}

export async function updateTaxRateController(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  const service: TaxRateService = req.app.locals.taxRateService;
  try {
    const result = await service.update(req.params.id, req.body);
    if (result.error) {
      res.status(404).json({ error: result.error });
      return;
    }
    await recordAudit(req, {
      action: 'UPDATE',
      tableName: 'tax_rates',
      recordId: req.params.id,
      newValues: req.body,
    });
    res.json({ success: true, data: result.tax_rate });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
}

export async function deleteTaxRateController(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  const service: TaxRateService = req.app.locals.taxRateService;
  try {
    const result = await service.delete(req.params.id);
    if (!result.success) {
      res.status(404).json({ error: result.error });
      return;
    }
    await recordAudit(req, {
      action: 'DELETE',
      tableName: 'tax_rates',
      recordId: req.params.id,
    });
    res.json({ success: true, message: 'Tasa tributaria eliminada correctamente' });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
}
