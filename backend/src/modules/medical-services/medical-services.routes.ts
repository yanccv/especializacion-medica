/**
 * Rutas del catálogo de servicios médicos
 * Medical-System — Consultorio Médico Especializado (Venezuela)
 */

import { Router } from 'express';
import {
  listMedicalServicesController,
  getMedicalServiceByIdController,
  createMedicalServiceController,
  updateMedicalServiceController,
  deleteMedicalServiceController,
} from './medical-services.controller';
import { authenticateMiddleware, authorizeAnyMiddleware } from '../auth/auth.controller';

const router = Router();
const READ = ['invoices:read', 'clinic_config:read', 'users:read'];
const WRITE = ['invoices:write', 'clinic_config:write', 'users:write'];

router.get('/', authenticateMiddleware, authorizeAnyMiddleware(READ), listMedicalServicesController);
router.get('/:id', authenticateMiddleware, authorizeAnyMiddleware(READ), getMedicalServiceByIdController);
router.post('/', authenticateMiddleware, authorizeAnyMiddleware(WRITE), createMedicalServiceController);
router.put('/:id', authenticateMiddleware, authorizeAnyMiddleware(WRITE), updateMedicalServiceController);
router.delete('/:id', authenticateMiddleware, authorizeAnyMiddleware(WRITE), deleteMedicalServiceController);

export default router;
