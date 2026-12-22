import { Router } from 'express';
import { authenticateMiddleware, authorizeAnyMiddleware } from '../auth/auth.controller';
import { createInvoiceSeriesController, listInvoiceSeriesController, updateInvoiceSeriesController } from './invoice-series.controller';

const router = Router();
const READ = ['invoices:read', 'users:read', 'clinic_config:read'];
const WRITE = ['invoices:write', 'clinic_config:write'];

router.get('/', authenticateMiddleware, authorizeAnyMiddleware(READ), listInvoiceSeriesController);
router.post('/', authenticateMiddleware, authorizeAnyMiddleware(WRITE), createInvoiceSeriesController);
router.put('/:id', authenticateMiddleware, authorizeAnyMiddleware(WRITE), updateInvoiceSeriesController);

export default router;
