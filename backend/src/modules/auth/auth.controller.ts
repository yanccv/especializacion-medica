/**
 * Controlador de autenticación
 * Medical-System — Consultorio Médico Especializado (Venezuela)
 */

import { Request, Response, NextFunction } from 'express';
import { recordAudit } from '../admin/audit.helper';
import {
  login,
  register,
  refreshAccessToken,
  changePassword,
  hasPermission,
  hasAnyPermission,
} from './auth.service';
import { verifyAccessToken } from './jwt.utils';
import { Client } from 'pg';

/**
 * Interfaz para request con usuario autenticado adjunto
 */
export interface AuthenticatedRequest extends Request {
  user?: {
    id: string;
    email: string;
    role_id: string;
    role_name: string;
    permissions: string[];
    clinic_config_id?: string;
  };
}

/**
 * POST /auth/login
 * Autentica un usuario y devuelve access_token y refresh_token
 */
export async function loginController(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  const client: Client = req.app.locals.dbClient;
  const jwtConfig: any = req.app.locals.jwtConfig;

  const { email, password }: { email: string; password: string } = req.body;

  if (!email || !password) {
    res.status(400).json({
      error: 'Email y contraseña son requeridos',
    });
    return;
  }

  try {
    const result = await login(client, { email, password }, jwtConfig);
    await recordAudit(req, {
      action: 'LOGIN',
      tableName: 'users',
      recordId: result.user.id,
      newValues: { email: result.user.email },
    });

    res.json({
      success: true,
      data: {
        user: {
          id: result.user.id,
          email: result.user.email,
          full_name: result.user.full_name,
          cedula: result.user.cedula,
          role_id: result.user.role_id,
          role_name: result.user.role_name,
          clinic_config_id: result.user.clinic_config_id,
        },
        access_token: result.access_token,
        refresh_token: result.refresh_token,
        expires_in: result.expires_in,
      },
    });
  } catch (error: any) {
    await recordAudit(req, {
      action: 'LOGIN_FAILED',
      tableName: 'users',
      newValues: { email },
    });
    res.status(401).json({
      error: error.message || 'Credenciales inválidas',
    });
  }
}

/**
 * POST /auth/register
 * Registro público: crea un usuario con rol "patient" y devuelve tokens.
 */
export async function registerController(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  const client: Client = req.app.locals.dbClient;
  const jwtConfig: any = req.app.locals.jwtConfig;

  const { email, password, full_name, cedula, phone, whatsapp } = req.body || {};

  if (!email || !password || !full_name || !cedula) {
    res.status(400).json({ error: 'Email, contraseña, nombre y cédula son requeridos' });
    return;
  }

  try {
    const result = await register(
      client,
      { email, password, full_name, cedula, phone, whatsapp },
      jwtConfig
    );
    await recordAudit(req, {
      action: 'REGISTER',
      tableName: 'users',
      recordId: result.user.id,
      newValues: { email: result.user.email, role_name: result.user.role_name },
    });

    res.status(201).json({
      success: true,
      data: {
        user: {
          id: result.user.id,
          email: result.user.email,
          full_name: result.user.full_name,
          cedula: result.user.cedula,
          role_id: result.user.role_id,
          role_name: result.user.role_name,
          clinic_config_id: result.user.clinic_config_id,
        },
        access_token: result.access_token,
        refresh_token: result.refresh_token,
        expires_in: result.expires_in,
      },
    });
  } catch (error: any) {
    const message = error.message || 'No se pudo registrar el usuario';
    const conflict = /ya existe/i.test(message);
    const badRequest = /requerid|inválid|contrase|formato/i.test(message);
    res.status(conflict ? 409 : badRequest ? 400 : 500).json({ error: message });
  }
}

/**
 * POST /auth/refresh
 * Renueva el access token usando un refresh token
 */
export async function refreshController(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  const client: Client = req.app.locals.dbClient;
  const jwtConfig: any = req.app.locals.jwtConfig;

  const { refresh_token }: { refresh_token?: string } = req.body;

  if (!refresh_token) {
    res.status(400).json({
      error: 'Refresh token es requerido',
    });
    return;
  }

  try {
    const result = await refreshAccessToken(client, refresh_token, jwtConfig);

    res.json({
      success: true,
      data: {
        access_token: result.access_token,
        refresh_token: result.refresh_token,
        expires_in: result.expires_in,
      },
    });
  } catch (error: any) {
    res.status(401).json({
      error: error.message || 'Token inválido o expirado',
    });
  }
}

/**
 * POST /auth/logout
 * Invalida la sesión del usuario (en una implementación completa se agregaría a una blacklist)
 */
export async function logoutController(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  // En una implementación con Redis/blacklist, aquí se invalidaría el token
  // Por ahora, el cliente simplemente debe descartar los tokens
  await recordAudit(req, {
    action: 'LOGOUT',
    tableName: 'users',
    recordId: req.user?.id,
  });
  res.json({
    success: true,
    message: 'Sesión cerrada correctamente',
  });
}

/**
 * POST /auth/change-password
 * Cambia la contraseña del usuario autenticado
 */
export async function changePasswordController(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  const client: Client = req.app.locals.dbClient;

  const { current_password, new_password }: {
    current_password: string;
    new_password: string;
  } = req.body;

  const userId = req.user?.id;

  if (!userId) {
    res.status(401).json({
      error: 'Usuario no autenticado',
    });
    return;
  }

  if (!current_password || !new_password) {
    res.status(400).json({
      error: 'Contraseña actual y nueva contraseña son requeridas',
    });
    return;
  }

  try {
    await changePassword(client, {
      user_id: userId,
      current_password,
      new_password,
    });
    await recordAudit(req, {
      action: 'CHANGE_PASSWORD',
      tableName: 'users',
      recordId: userId,
    });

    res.json({
      success: true,
      message: 'Contraseña actualizada correctamente',
    });
  } catch (error: any) {
    res.status(400).json({
      error: error.message || 'Error al cambiar la contraseña',
    });
  }
}

/**
 * Middleware de autenticación — Verifica JWT en header Authorization
 * Adjunta el usuario autenticado a req.user
 */
export function authenticateMiddleware(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): void {
  const jwtConfig: any = req.app.locals.jwtConfig;
  const authHeader = req.headers.authorization;

  // Extraer token Bearer
  const parts = authHeader ? authHeader.split(' ') : [];
  if (parts.length !== 2 || parts[0] !== 'Bearer') {
    res.status(401).json({
      error: 'Token de autorización requerido (formato: Bearer <token>)',
    });
    return;
  }

  const token = parts[1];

  try {
    // Verificar access token
    const decoded = verifyAccessToken(token, jwtConfig);

    // Adjuntar usuario al request
    req.user = {
      id: decoded.sub,
      email: decoded.email,
      role_id: decoded.role_id,
      role_name: decoded.role_name,
      permissions: decoded.permissions || [],
      clinic_config_id: decoded.clinic_config_id,
    };

    next();
  } catch (error: any) {
    res.status(401).json({
      error: 'Token inválido o expirado',
    });
  }
}

/**
 * Middleware de autorización — Verifica que el usuario tenga un permiso específico
 * @param requiredPermission - Permiso requerido en formato "resource:action"
 */
export function authorizeMiddleware(requiredPermission: string) {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction): void => {
    if (!req.user) {
      res.status(401).json({
        error: 'Autenticación requerida',
      });
      return;
    }

    const hasPerm = hasPermission(req.user.permissions, requiredPermission);

    if (!hasPerm) {
      res.status(403).json({
        error: `Permiso requerido: ${requiredPermission}`,
      });
      return;
    }

    next();
  };
}

/**
 * Middleware de autorización — Verifica que el usuario tenga alguno de los permisos
 * @param requiredPermissions - Lista de permisos en formato "resource:action"
 */
export function authorizeAnyMiddleware(requiredPermissions: string[]) {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction): void => {
    if (!req.user) {
      res.status(401).json({
        error: 'Autenticación requerida',
      });
      return;
    }

    const hasPerm = hasAnyPermission(req.user.permissions, requiredPermissions);

    if (!hasPerm) {
      res.status(403).json({
        error: `Uno de los siguientes permisos es requerido: ${requiredPermissions.join(', ')}`,
      });
      return;
    }

    next();
  };
}