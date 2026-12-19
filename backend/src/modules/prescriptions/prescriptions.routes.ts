/**
 * Rutas de recetas
 * Medical-System — Consultorio Médico Especializado (Venezuela)
 */

import { Router } from 'express';
import {
  listPrescriptionsController,
  getPrescriptionByIdController,
  createPrescriptionController,
  renewPrescriptionController,
} from './prescriptions.controller';
import { authenticateMiddleware, authorizeAnyMiddleware } from '../auth/auth.controller';

const router = Router();
const READ_PERMS = ['prescriptions:read', 'users:read'];
const WRITE_PERMS = ['prescriptions:write'];

router.get('/', authenticateMiddleware, authorizeAnyMiddleware(READ_PERMS), listPrescriptionsController);
router.get('/:id', authenticateMiddleware, authorizeAnyMiddleware(READ_PERMS), getPrescriptionByIdController);
router.post('/', authenticateMiddleware, authorizeAnyMiddleware(WRITE_PERMS), createPrescriptionController);
router.post('/:id/renew', authenticateMiddleware, authorizeAnyMiddleware(WRITE_PERMS), renewPrescriptionController);

export default router;
