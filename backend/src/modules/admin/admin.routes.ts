/**
 * Rutas de administración del sistema
 * Medical-Vital — Consultorio Médico Especializado (Venezuela)
 * 
 * Principio SRP: Solo define rutas y vincula middlewares/controladores.
 */

import { Router } from 'express';
import {
  listUsersController,
  createUserController,
  getUserByIdController,
  updateUserController,
  deactivateUserController,
  listSystemConfigsController,
  setSystemConfigController,
  listAuditLogsController,
  getAdminStatsController,
} from './admin.controller';
import {
  authenticateMiddleware,
  authorizeMiddleware,
  authorizeAnyMiddleware,
  AuthenticatedRequest,
} from '../auth/auth.controller';

const router = Router();

/**
 * @route   GET /api/v1/admin/users
 * @desc    Listar usuarios con filtros y paginación
 * @access  Privado (solo administrador)
 */
router.get(
  '/users',
  authenticateMiddleware,
  authorizeMiddleware('users:read'),
  listUsersController
);

/**
 * @route   POST /api/v1/admin/users
 * @desc    Crear un nuevo usuario
 * @access  Privado (solo administrador)
 */
router.post(
  '/users',
  authenticateMiddleware,
  authorizeMiddleware('users:write'),
  createUserController
);

/**
 * @route   GET /api/v1/admin/users/:id
 * @desc    Obtener usuario por ID
 * @access  Privado (solo administrador)
 */
router.get(
  '/users/:id',
  authenticateMiddleware,
  authorizeMiddleware('users:read'),
  getUserByIdController
);

/**
 * @route   PUT /api/v1/admin/users/:id
 * @desc    Actualizar usuario
 * @access  Privado (solo administrador)
 */
router.put(
  '/users/:id',
  authenticateMiddleware,
  authorizeMiddleware('users:write'),
  updateUserController
);

/**
 * @route   DELETE /api/v1/admin/users/:id
 * @desc    Desactivar usuario
 * @access  Privado (solo administrador)
 */
router.delete(
  '/users/:id',
  authenticateMiddleware,
  authorizeMiddleware('users:delete'),
  deactivateUserController
);

/**
 * @route   GET /api/v1/admin/config
 * @desc    Listar configuraciones del sistema
 * @access  Privado (solo administrador)
 */
router.get(
  '/config',
  authenticateMiddleware,
  authorizeMiddleware('clinic_config:read'),
  listSystemConfigsController
);

/**
 * @route   POST /api/v1/admin/config
 * @desc    Establecer configuración del sistema
 * @access  Privado (solo administrador)
 */
router.post(
  '/config',
  authenticateMiddleware,
  authorizeMiddleware('clinic_config:write'),
  setSystemConfigController
);

/**
 * @route   GET /api/v1/admin/audit-logs
 * @desc    Listar logs de auditoría
 * @access  Privado (solo administrador)
 */
router.get(
  '/audit-logs',
  authenticateMiddleware,
  authorizeMiddleware('audit_logs:read'),
  listAuditLogsController
);

/**
 * @route   GET /api/v1/admin/stats
 * @desc    Obtener estadísticas administrativas
 * @access  Privado (solo administrador)
 */
router.get(
  '/stats',
  authenticateMiddleware,
  authorizeMiddleware('reports:read'),
  getAdminStatsController
);

export default router;