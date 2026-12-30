/**
 * Rutas de tasas de cambio configurables para la factura física
 * Medical-System — Consultorio Médico Especializado (Venezuela)
 */

import { Router } from 'express';
import {
  listCurrencyRatesController,
  saveCurrencyRateController,
  deleteCurrencyRateController,
} from './currency-rates.controller';
import { authenticateMiddleware, authorizeAnyMiddleware } from '../auth/auth.controller';

const router = Router();
const READ = ['clinic_config:read', 'invoices:read', 'users:read'];
const WRITE = ['clinic_config:write', 'invoices:write', 'users:write'];

router.get('/', authenticateMiddleware, authorizeAnyMiddleware(READ), listCurrencyRatesController);
router.post('/', authenticateMiddleware, authorizeAnyMiddleware(WRITE), saveCurrencyRateController);
router.delete('/:id', authenticateMiddleware, authorizeAnyMiddleware(WRITE), deleteCurrencyRateController);

export default router;
