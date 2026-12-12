/**
 * Utilidades JWT — jsonwebtoken
 * Medical-System — Consultorio Médico Especializado (Venezuela)
 */

import jwt, { SignOptions, VerifyOptions, JwtPayload } from 'jsonwebtoken';
import {
  AccessTokenPayload,
  RefreshTokenPayload,
  JwtConfig,
  AuthUser,
} from './auth.types';

/**
 * Genera un access token JWT
 * @param payload - Datos del usuario (sub, email, role_id, role_name, permissions)
 * @param config - Configuración JWT
 * @returns Token firmado y su tiempo de expiración en segundos
 */
export function generateAccessToken(
  payload: Omit<AccessTokenPayload, 'iat' | 'exp'>,
  config: JwtConfig
): { token: string; expiresIn: number } {
  const accessOptions: SignOptions = {
    expiresIn: config.accessExpiresIn as SignOptions['expiresIn'],
    issuer: 'medical-vital',
    audience: 'medical-vital-api',
  };

  const token = jwt.sign(payload, config.accessSecret, accessOptions);

  // Convertir expiresIn a segundos numéricos
  const expiresIn = parseExpiresIn(config.accessExpiresIn);

  return { token, expiresIn };
}

/**
 * Genera un refresh token JWT
 * @param payload - Datos mínimos (sub)
 * @param config - Configuración JWT
 * @returns Token firmado y su tiempo de expiración en segundos
 */
export function generateRefreshToken(
  payload: Omit<RefreshTokenPayload, 'iat' | 'exp'>,
  config: JwtConfig
): { token: string; expiresIn: number } {
  const refreshOptions: SignOptions = {
    expiresIn: config.refreshExpiresIn as SignOptions['expiresIn'],
    issuer: 'medical-vital',
    audience: 'medical-vital-api',
  };

  const token = jwt.sign(payload, config.refreshSecret, refreshOptions);

  const expiresIn = parseExpiresIn(config.refreshExpiresIn);

  return { token, expiresIn };
}

/**
 * Verifica y decodifica un access token
 * @param token - Token JWT
 * @param config - Configuración JWT
 * @returns Payload decodado o lanza error
 */
export function verifyAccessToken(
  token: string,
  config: JwtConfig
): AccessTokenPayload {
  const verifyOptions: VerifyOptions = {
    issuer: 'medical-vital',
    audience: 'medical-vital-api',
  };

  const decoded = jwt.verify(token, config.accessSecret, verifyOptions);

  if (typeof decoded === 'string') {
    throw new Error('Token inválido');
  }

  return decoded as AccessTokenPayload;
}

/**
 * Verifica y decodifica un refresh token
 * @param token - Token JWT
 * @param config - Configuración JWT
 * @returns Payload decodado o lanza error
 */
export function verifyRefreshToken(
  token: string,
  config: JwtConfig
): RefreshTokenPayload {
  const verifyOptions: VerifyOptions = {
    issuer: 'medical-vital',
    audience: 'medical-vital-api',
  };

  const decoded = jwt.verify(token, config.refreshSecret, verifyOptions);

  if (typeof decoded === 'string') {
    throw new Error('Token inválido');
  }

  return decoded as RefreshTokenPayload;
}

/**
 * Extrae el token del header Authorization (formato Bearer)
 * @param authHeader - Valor del header Authorization
 * @returns Token JWT o null si no tiene formato válido
 */
export function extractBearerToken(authHeader?: string): string | null {
  if (!authHeader) {
    return null;
  }

  const parts = authHeader.split(' ');
  if (parts.length !== 2 || parts[0] !== 'Bearer') {
    return null;
  }

  return parts[1];
}

/**
 * Convierte una cadena de tiempo (ej. "15m", "7d", "3600") a segundos
 * @param expiresIn - Cadena de tiempo
 * @returns Segundos numéricos
 */
function parseExpiresIn(expiresIn: string): number {
  const match = expiresIn.match(/^(\d+)([smhd])$/);
  if (!match) {
    return 0;
  }

  const value = parseInt(match[1], 10);
  const unit = match[2];

  switch (unit) {
    case 's':
      return value;
    case 'm':
      return value * 60;
    case 'h':
      return value * 3600;
    case 'd':
      return value * 86400;
    default:
      return 0;
  }
}

/**
 * Construye un objeto AuthUser desde una fila de la base de datos y permisos
 */
export function buildAuthUser(
  user: {
    id: string;
    email: string;
    full_name: string;
    cedula: string;
    role_id: string;
    role_name: string;
    clinic_config_id?: string;
  },
  permissions: string[]
): AuthUser {
  return {
    id: user.id,
    email: user.email,
    full_name: user.full_name,
    cedula: user.cedula,
    role_id: user.role_id,
    role_name: user.role_name,
    clinic_config_id: user.clinic_config_id,
    permissions,
  };
}