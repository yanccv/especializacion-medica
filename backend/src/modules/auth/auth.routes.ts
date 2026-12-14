/**
 * Rutas de autenticación
 * Medical-System — Consultorio Médico Especializado (Venezuela)
 */

import { Router } from 'express';
import {
  loginController,
  registerController,
  refreshController,
  logoutController,
  changePasswordController,
  authenticateMiddleware,
  AuthenticatedRequest,
} from './auth.controller';

const router = Router();

/**
 * Rutas públicas (no requieren autenticación)
 */

/**
 * @route   POST /api/v1/auth/login
 * @desc    Autenticar usuario y obtener tokens
 * @access  Público
 */
router.post('/login', loginController);

/**
 * @route   POST /api/v1/auth/register
 * @desc    Registrar usuario paciente y obtener tokens
 * @access  Público
 */
router.post('/register', registerController);

/**
 * @route   POST /api/v1/auth/refresh
 * @desc    Renovar access token usando refresh token
 * @access  Público
 */
router.post('/refresh', refreshController);

/**
 * Rutas protegidas (requieren autenticación)
 */

/**
 * @route   POST /api/v1/auth/logout
 * @desc    Cerrar sesión
 * @access  Privado (requiere autenticación)
 */
router.post('/logout', authenticateMiddleware, logoutController);

/**
 * @route   POST /api/v1/auth/change-password
 * @desc    Cambiar contraseña del usuario autenticado
 * @access  Privado (requiere autenticación)
 */
router.post(
  '/change-password',
  authenticateMiddleware,
  changePasswordController
);

/**
 * Ejemplo de ruta protegida con permiso específico
 * @route   GET /api/v1/auth/me
 * @desc    Obtener información del usuario autenticado
 * @access  Privado (requiere autenticación)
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