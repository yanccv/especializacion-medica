/**
 * Rutas de tipos de receta
 * Medical-System — Consultorio Médico Especializado (Venezuela)
 */

import { Router } from 'express';
import {
  listPrescriptionTypesController,
  getPrescriptionTypeByIdController,
  getPrescriptionTypeByCodeController,
} from './prescription-types.controller';
import { authenticateMiddleware, authorizeAnyMiddleware } from '../auth/auth.controller';

const router = Router();
const READ_PERMS = ['prescriptions:read', 'users:read'];

router.get('/', authenticateMiddleware, authorizeAnyMiddleware(READ_PERMS), listPrescriptionTypesController);
router.get('/code/:code', authenticateMiddleware, authorizeAnyMiddleware(READ_PERMS), getPrescriptionTypeByCodeController);
router.get('/:id', authenticateMiddleware, authorizeAnyMiddleware(READ_PERMS), getPrescriptionTypeByIdController);

export default router;
