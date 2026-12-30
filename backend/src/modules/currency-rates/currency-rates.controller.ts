/**
 * Controlador HTTP de tasas de cambio configurables
 * Medical-System — Consultorio Médico Especializado (Venezuela)
 */

import { Response } from 'express';
import { AuthenticatedRequest } from '../auth/auth.controller';
import { CurrencyRateService } from './currency-rates.service';

export async function listCurrencyRatesController(
  _req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  const service: CurrencyRateService = _req.app.locals.currencyRateService;
  try {
    const result = await service.list();
    res.json({ success: true, data: result.rates });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
}

export async function saveCurrencyRateController(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  const service: CurrencyRateService = req.app.locals.currencyRateService;
  try {
    const result = await service.save(req.body);
    if (result.error || !result.rate) {
      res.status(400).json({ error: result.error || 'No se pudo guardar la tasa' });
      return;
    }
    res.status(201).json({ success: true, data: result.rate });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
}

export async function deleteCurrencyRateController(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  const service: CurrencyRateService = req.app.locals.currencyRateService;
  try {
    const result = await service.delete(req.params.id);
    if (!result.success) {
      res.status(404).json({ error: result.error });
      return;
    }
    res.json({ success: true, message: 'Tasa de cambio eliminada correctamente' });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
}
