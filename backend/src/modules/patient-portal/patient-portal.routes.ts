/**
 * Rutas del portal del paciente
 * Medical-System — Consultorio Médico Especializado (Venezuela)
 *
 * Principio SRP: solo define rutas y vincula middlewares/controladores.
 */

import { Router } from 'express';
import {
  authenticatePortalMiddleware,
  portalAppointmentsController,
  portalInvoicePdfController,
  portalInvoicesController,
  portalLoginController,
  portalMeController,
  portalPrescriptionPdfController,
  portalPrescriptionsController,
  portalUpdateConsentsController,
} from './patient-portal.controller';

const router = Router();

/** Acceso público con cédula + fecha de nacimiento */
router.post('/login', portalLoginController);

/** Rutas protegidas con token del portal */
router.get('/me', authenticatePortalMiddleware, portalMeController);
router.get('/appointments', authenticatePortalMiddleware, portalAppointmentsController);
router.get('/prescriptions', authenticatePortalMiddleware, portalPrescriptionsController);
router.get(
  '/prescriptions/:id/pdf',
  authenticatePortalMiddleware,
  portalPrescriptionPdfController
);
router.get('/invoices', authenticatePortalMiddleware, portalInvoicesController);
router.get('/invoices/:id/pdf', authenticatePortalMiddleware, portalInvoicePdfController);
router.patch('/consents', authenticatePortalMiddleware, portalUpdateConsentsController);

export default router;
