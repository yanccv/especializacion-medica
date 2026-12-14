/**
 * Rutas de plantillas BASE por especialidad
 * Medical-System — Consultorio Médico Especializado (Venezuela)
 */

import { Router } from 'express';
import { listBaseTemplatesController } from './specialty-templates.controller';
import {
  authenticateMiddleware,
  authorizeAnyMiddleware,
} from '../auth/auth.controller';

const READ_PERMISSIONS = ['clinic_config:read', 'users:read'];

function createBaseTemplateRoutes(prefix: string): Router {
  const router = Router();

  router.get(
    `${prefix}/:id/base-templates`,
    authenticateMiddleware,
    authorizeAnyMiddleware(READ_PERMISSIONS),
    listBaseTemplatesController
  );

  return router;
}

/** Montada en `/api/v1/specialties` → `/:id/base-templates` */
export const baseTemplateRoutes = createBaseTemplateRoutes('');

/** Montada en `/api/v1/clinic/specialties` → `/:id/base-templates` */
export const clinicBaseTemplateRoutes = createBaseTemplateRoutes('');

export default baseTemplateRoutes;
