/**
 * Rutas de recetas
 * Medical-System — Consultorio Médico Especializado (Venezuela)
 */

import { Router } from 'express';
import {
  listPrescriptionsController,
  getPrescriptionByIdController,
  getPrescriptionPdfController,
  getPrescriptionSecurePdfController,
  createPrescriptionController,
  renewPrescriptionController,
  sendPrescriptionEmailController,
  sendPrescriptionWhatsAppController,
  getPatientMedicationHistoryController,
} from './prescriptions.controller';
import { authenticateMiddleware, authorizeAnyMiddleware } from '../auth/auth.controller';

const router = Router();
const READ_PERMS = ['prescriptions:read', 'users:read'];
const WRITE_PERMS = ['prescriptions:write'];

// Enlace público seguro (token firmado, sin sesión)
router.get('/:id/secure-pdf', getPrescriptionSecurePdfController);

router.get('/', authenticateMiddleware, authorizeAnyMiddleware(READ_PERMS), listPrescriptionsController);
router.get('/patient/:id/history', authenticateMiddleware, authorizeAnyMiddleware(READ_PERMS), getPatientMedicationHistoryController);
router.get('/:id/pdf', authenticateMiddleware, authorizeAnyMiddleware(READ_PERMS), getPrescriptionPdfController);
router.get('/:id', authenticateMiddleware, authorizeAnyMiddleware(READ_PERMS), getPrescriptionByIdController);
router.post('/', authenticateMiddleware, authorizeAnyMiddleware(WRITE_PERMS), createPrescriptionController);
router.post('/:id/renew', authenticateMiddleware, authorizeAnyMiddleware(WRITE_PERMS), renewPrescriptionController);
router.post('/:id/send-email', authenticateMiddleware, authorizeAnyMiddleware(WRITE_PERMS), sendPrescriptionEmailController);
router.post('/:id/send-whatsapp', authenticateMiddleware, authorizeAnyMiddleware(WRITE_PERMS), sendPrescriptionWhatsAppController);

export default router;
