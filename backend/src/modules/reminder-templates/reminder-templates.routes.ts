/**
 * Rutas de plantillas de recordatorio según especialidad
 * Medical-System — Consultorio Médico Especializado (Venezuela)
 */

import { Router } from 'express';
import {
  listReminderTemplatesController,
  saveReminderTemplateController,
  restoreReminderDefaultsController,
  previewReminderController,
} from './reminder-templates.controller';
import { authenticateMiddleware, authorizeAnyMiddleware } from '../auth/auth.controller';

const router = Router();
const READ = ['notifications:read', 'clinic_config:read'];
const WRITE = ['notifications:write', 'clinic_config:write'];

router.get('/', authenticateMiddleware, authorizeAnyMiddleware(READ), listReminderTemplatesController);
router.post('/', authenticateMiddleware, authorizeAnyMiddleware(WRITE), saveReminderTemplateController);
router.post('/preview', authenticateMiddleware, authorizeAnyMiddleware(READ), previewReminderController);
router.post(
  '/restore/:specialtyId',
  authenticateMiddleware,
  authorizeAnyMiddleware(WRITE),
  restoreReminderDefaultsController
);

export default router;
