/**
 * Rutas de administración del sistema
 * Medical-System — Consultorio Médico Especializado (Venezuela)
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
  listRolesController,
  createRoleController,
  getRoleByIdController,
  updateRoleController,
  deleteRoleController,
  listPermissionsController,
  getRolePermissionsController,
  assignPermissionsController,
  revokePermissionController,
} from './admin.controller';
import { getAdminReportsController } from '../reports/reports.controller';
import {
  getSeniatLogsController,
  getSeniatLogByIdController,
} from '../invoices/seniat-traceability.controller';
import {
  authenticateMiddleware,
  authorizeMiddleware,
  authorizeAnyMiddleware,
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

/**
 * @route   GET /api/v1/admin/reports
 * @desc    Reportes globales de recaudación, facturación, actividad y SENIAT
 * @access  Privado (requiere reports:read)
 */
router.get(
  '/reports',
  authenticateMiddleware,
  authorizeMiddleware('reports:read'),
  getAdminReportsController
);

// ============================================================================
// Roles y Permisos (Tarea 1.11)
// ============================================================================

/**
 * @route   GET /api/v1/admin/roles
 * @desc    Listar todos los roles del sistema y personalizados
 * @access  Privado (administrador)
 */
router.get(
  '/roles',
  authenticateMiddleware,
  authorizeMiddleware('roles:read'),
  listRolesController
);

/**
 * @route   POST /api/v1/admin/roles
 * @desc    Crear un nuevo rol personalizado
 * @access  Privado (administrador)
 */
router.post(
  '/roles',
  authenticateMiddleware,
  authorizeMiddleware('roles:write'),
  createRoleController
);

/**
 * @route   GET /api/v1/admin/roles/:id
 * @desc    Obtener detalle de un rol con sus permisos
 * @access  Privado (administrador)
 */
router.get(
  '/roles/:id',
  authenticateMiddleware,
  authorizeMiddleware('roles:read'),
  getRoleByIdController
);

/**
 * @route   PUT /api/v1/admin/roles/:id
 * @desc    Actualizar nombre y descripción de un rol
 * @access  Privado (administrador)
 */
router.put(
  '/roles/:id',
  authenticateMiddleware,
  authorizeMiddleware('roles:write'),
  updateRoleController
);

/**
 * @route   DELETE /api/v1/admin/roles/:id
 * @desc    Eliminar un rol personalizado (no roles de sistema)
 * @access  Privado (administrador)
 */
router.delete(
  '/roles/:id',
  authenticateMiddleware,
  authorizeMiddleware('roles:delete'),
  deleteRoleController
);

/**
 * @route   GET /api/v1/admin/permissions
 * @desc    Listar todos los permisos disponibles
 * @access  Privado (administrador)
 */
router.get(
  '/permissions',
  authenticateMiddleware,
  authorizeMiddleware('permissions:read'),
  listPermissionsController
);

/**
 * @route   GET /api/v1/admin/roles/:id/permissions
 * @desc    Listar permisos asignados a un rol
 * @access  Privado (administrador)
 */
router.get(
  '/roles/:id/permissions',
  authenticateMiddleware,
  authorizeAnyMiddleware(['roles:read', 'permissions:read']),
  getRolePermissionsController
);

/**
 * @route   POST /api/v1/admin/roles/:id/permissions
 * @desc    Asignar uno o más permisos a un rol
 * @access  Privado (administrador)
 */
router.post(
  '/roles/:id/permissions',
  authenticateMiddleware,
  authorizeAnyMiddleware(['roles:write', 'permissions:write']),
  assignPermissionsController
);

/**
 * @route   DELETE /api/v1/admin/roles/:id/permissions/:permission_id
 * @desc    Revocar un permiso de un rol
 * @access  Privado (administrador)
 */
router.delete(
  '/roles/:id/permissions/:permission_id',
  authenticateMiddleware,
  authorizeAnyMiddleware(['roles:write', 'permissions:write']),
  revokePermissionController
);

/**
 * @route   GET /api/v1/admin/seniat-logs
 * @desc    Trazabilidad global de autorizaciones SENIAT con filtros y resumen
 * @access  Privado (audit_logs:read o reports:read)
 */
router.get(
  '/seniat-logs',
  authenticateMiddleware,
  authorizeAnyMiddleware(['audit_logs:read', 'reports:read']),
  getSeniatLogsController
);

/**
 * @route   GET /api/v1/admin/seniat-logs/:id
 * @desc    Detalle de un intento de autorización SENIAT (incluye XML)
 * @access  Privado (audit_logs:read o reports:read)
 */
router.get(
  '/seniat-logs/:id',
  authenticateMiddleware,
  authorizeAnyMiddleware(['audit_logs:read', 'reports:read']),
  getSeniatLogByIdController
);

export default router;