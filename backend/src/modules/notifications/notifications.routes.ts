/**
 * Rutas de notificaciones
 * Medical-System — Consultorio Médico Especializado (Venezuela)
 * 
 * Principio SRP: Solo define rutas y vincula middlewares/controladores.
 */

import { Router } from 'express';
import {
  createTemplateController,
  listTemplatesController,
  getTemplateController,
  sendEmailController,
  sendEmailTemplateController,
  listLogsController,
  getLogController,
  renderTemplateController,
} from './notifications.controller';
import {
  authenticateMiddleware,
  authorizeMiddleware,
  authorizeAnyMiddleware,
  AuthenticatedRequest,
} from '../auth/auth.controller';

const router = Router();

/**
 * @route   POST /api/v1/notifications/templates
 * @desc    Crear plantilla de notificación
 * @access  Privado (solo administrador)
 */
router.post(
  '/templates',
  authenticateMiddleware,
  authorizeMiddleware('notifications:write'),
  createTemplateController
);

/**
 * @route   GET /api/v1/notifications/templates
 * @desc    Listar plantillas de notificación
 * @access  Privado (requiere autenticación)
 */
router.get(
  '/templates',
  authenticateMiddleware,
  authorizeAnyMiddleware(['notifications:read', 'users:read']),
  listTemplatesController
);

/**
 * @route   GET /api/v1/notifications/templates/:id
 * @desc    Obtener plantilla por ID
 * @access  Privado (requiere autenticación)
 */
router.get(
  '/templates/:id',
  authenticateMiddleware,
  authorizeAnyMiddleware(['notifications:read', 'users:read']),
  getTemplateController
);

/**
 * @route   POST /api/v1/notifications/email
 * @desc    Enviar correo electrónico directo
 * @access  Privado (requiere autenticación)
 */
router.post(
  '/email',
  authenticateMiddleware,
  authorizeAnyMiddleware(['notifications:write', 'users:write']),
  sendEmailController
);

/**
 * @route   POST /api/v1/notifications/send-email-template
 * @desc    Enviar correo usando plantilla
 * @access  Privado (requiere autenticación)
 */
router.post(
  '/send-email-template',
  authenticateMiddleware,
  authorizeAnyMiddleware(['notifications:write', 'users:write']),
  sendEmailTemplateController
);

/**
 * @route   GET /api/v1/notifications/logs
 * @desc    Listar logs de notificación
 * @access  Privado (requiere autenticación)
 */
router.get(
  '/logs',
  authenticateMiddleware,
  authorizeAnyMiddleware(['notifications:read', 'users:read']),
  listLogsController
);

/**
 * @route   GET /api/v1/notifications/logs/:id
 * @desc    Obtener log de notificación por ID
 * @access  Privado (requiere autenticación)
 */
router.get(
  '/logs/:id',
  authenticateMiddleware,
  authorizeAnyMiddleware(['notifications:read', 'users:read']),
  getLogController
);

/**
 * @route   POST /api/v1/notifications/render-template
 * @desc    Renderizar plantilla con valores (prueba previa)
 * @access  Privado (requiere autenticación)
 */
router.post(
  '/render-template',
  authenticateMiddleware,
  authorizeAnyMiddleware(['notifications:write', 'users:write']),
  renderTemplateController
);

export default router;