/**
 * Rutas de medicamentos
 * Medical-System — Consultorio Médico Especializado (Venezuela)
 */

import { Router } from 'express';
import {
  listMedicationsController,
  getMedicationByIdController,
  createMedicationController,
  updateMedicationController,
  deleteMedicationController,
} from './medications.controller';
import { authenticateMiddleware, authorizeAnyMiddleware } from '../auth/auth.controller';

const router = Router();
const READ_PERMS = ['prescriptions:read', 'users:read'];
const WRITE_PERMS = ['prescriptions:write', 'clinic_config:write'];

router.get('/', authenticateMiddleware, authorizeAnyMiddleware(READ_PERMS), listMedicationsController);
router.get('/:id', authenticateMiddleware, authorizeAnyMiddleware(READ_PERMS), getMedicationByIdController);
router.post('/', authenticateMiddleware, authorizeAnyMiddleware(WRITE_PERMS), createMedicationController);
router.put('/:id', authenticateMiddleware, authorizeAnyMiddleware(WRITE_PERMS), updateMedicationController);
router.delete('/:id', authenticateMiddleware, authorizeAnyMiddleware(WRITE_PERMS), deleteMedicationController);

export default router;
