/**
 * Rutas de plantillas personalizadas del consultorio
 * Medical-System — Consultorio Médico Especializado (Venezuela)
 *
 * Principio SRP: solo define rutas y vincula middlewares/controladores.
 */

import { Router } from 'express';
import {
  createClinicTemplateController,
  listClinicTemplatesController,
  getClinicTemplateController,
  updateClinicTemplateController,
  activateClinicTemplateController,
  deleteClinicTemplateController,
} from './clinic-templates.controller';
import {
  authenticateMiddleware,
  authorizeAnyMiddleware,
} from '../auth/auth.controller';

const router = Router();
const READ = ['clinic_config:read', 'users:read'];
const WRITE = ['clinic_config:write', 'users:write'];

router.get(
  '/consultation-templates',
  authenticateMiddleware,
  authorizeAnyMiddleware(READ),
  listClinicTemplatesController
);

router.post(
  '/consultation-templates',
  authenticateMiddleware,
  authorizeAnyMiddleware(WRITE),
  createClinicTemplateController
);

router.get(
  '/consultation-templates/:id',
  authenticateMiddleware,
  authorizeAnyMiddleware(READ),
  getClinicTemplateController
);

router.put(
  '/consultation-templates/:id',
  authenticateMiddleware,
  authorizeAnyMiddleware(WRITE),
  updateClinicTemplateController
);

router.post(
  '/consultation-templates/:id/activate',
  authenticateMiddleware,
  authorizeAnyMiddleware(WRITE),
  activateClinicTemplateController
);

router.delete(
  '/consultation-templates/:id',
  authenticateMiddleware,
  authorizeAnyMiddleware(WRITE),
  deleteClinicTemplateController
);

export default router;
