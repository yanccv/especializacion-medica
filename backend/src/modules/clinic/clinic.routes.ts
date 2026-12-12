/**
 * Rutas de configuración del consultorio
 * Medical-System — Consultorio Médico Especializado (Venezuela)
 * 
 * Principio SRP: Solo define rutas y vincula middlewares/controladores.
 */

import { Router } from 'express';
import {
  getConfigController,
  getConfigByIdController,
  createConfigController,
  updateConfigController,
  deactivateConfigController,
} from './clinic.controller';
import {
  authenticateMiddleware,
  authorizeMiddleware,
  authorizeAnyMiddleware,
  AuthenticatedRequest,
} from '../auth/auth.controller';

const router = Router();

/**
 * @route   GET /api/v1/clinic/config
 * @desc    Obtener configuración activa del consultorio
 * @access  Privado (requiere autenticación)
 */
router.get(
  '/config',
  authenticateMiddleware,
  authorizeAnyMiddleware(['clinic_config:read', 'users:read']),
  getConfigController
);

/**
 * @route   GET /api/v1/clinic/config/:id
 * @desc    Obtener configuración por ID
 * @access  Privado (requiere autenticación)
 */
router.get(
  '/config/:id',
  authenticateMiddleware,
  authorizeAnyMiddleware(['clinic_config:read', 'users:read']),
  getConfigByIdController
);

/**
 * @route   POST /api/v1/clinic/config
 * @desc    Crear configuración del consultorio
 * @access  Privado (solo médico titular o administrador)
 */
router.post(
  '/config',
  authenticateMiddleware,
  authorizeAnyMiddleware(['clinic_config:write', 'users:write']),
  createConfigController
);

/**
 * @route   PUT /api/v1/clinic/config/:id
 * @desc    Actualizar configuración del consultorio
 * @access  Privado (solo médico titular o administrador)
 */
router.put(
  '/config/:id',
  authenticateMiddleware,
  authorizeAnyMiddleware(['clinic_config:write', 'users:write']),
  updateConfigController
);

/**
 * @route   DELETE /api/v1/clinic/config/:id
 * @desc    Desactivar configuración del consultorio
 * @access  Privado (solo administrador)
 */
router.delete(
  '/config/:id',
  authenticateMiddleware,
  authorizeMiddleware('clinic_config:write'),
  deactivateConfigController
);

/**
 * Ejemplo de ruta para obtener información del usuario autenticado
 * @route   GET /api/v1/clinic/me
 * @desc    Obtener perfil del usuario autenticado
 * @access  Privado
 */
router.get('/me', authenticateMiddleware, (req: AuthenticatedRequest, res) => {
  if (!req.user) {
    res.status(401).json({ error: 'No autenticado' });
    return;
  }
  res.json({
    success: true,
    data: {
      user: {
        id: req.user.id,
        email: req.user.email,
        role_id: req.user.role_id,
        role_name: req.user.role_name,
        permissions: req.user.permissions,
      },
    },
  });
});

export default router;