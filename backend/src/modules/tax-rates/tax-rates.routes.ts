/**
 * Rutas del catálogo de tasas IVA/ISLR
 * Medical-System — Consultorio Médico Especializado (Venezuela)
 */

import { Router } from 'express';
import {
  listTaxRatesController,
  getActiveTaxRateController,
  createTaxRateController,
  updateTaxRateController,
  deleteTaxRateController,
} from './tax-rates.controller';
import { authenticateMiddleware, authorizeAnyMiddleware } from '../auth/auth.controller';

const router = Router();
const READ = ['clinic_config:read', 'invoices:read', 'users:read'];
const WRITE = ['clinic_config:write', 'invoices:write', 'users:write'];

router.get('/', authenticateMiddleware, authorizeAnyMiddleware(READ), listTaxRatesController);
router.get('/active', authenticateMiddleware, authorizeAnyMiddleware(READ), getActiveTaxRateController);
router.post('/', authenticateMiddleware, authorizeAnyMiddleware(WRITE), createTaxRateController);
router.put('/:id', authenticateMiddleware, authorizeAnyMiddleware(WRITE), updateTaxRateController);
router.delete('/:id', authenticateMiddleware, authorizeAnyMiddleware(WRITE), deleteTaxRateController);

export default router;
