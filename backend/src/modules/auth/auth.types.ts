/**
 * Tipos e interfaces del módulo de autenticación
 * Medical-System — Consultorio Médico Especializado (Venezuela)
 */

import { JwtPayload } from 'jsonwebtoken';

/**
 * Datos de un usuario autenticado
 */
export interface AuthUser {
  id: string;
  email: string;
  full_name: string;
  cedula: string;
  role_id: string;
  role_name: string;
  clinic_config_id?: string;
  permissions: string[]; // lista de "resource:action" ej. "patients:read"
}

/**
 * Payload del access token JWT
 */
export interface AccessTokenPayload extends JwtPayload {
  sub: string; // user id
  email: string;
  role_id: string;
  role_name: string;
  permissions: string[];
  clinic_config_id?: string; // consultorio activo del usuario
}

/**
 * Payload del refresh token JWT
 */
export interface RefreshTokenPayload extends JwtPayload {
  sub: string; // user id
  token_type: 'refresh';
}

/**
 * Datos para login
 */
export interface LoginInput {
  email: string;
  password: string;
}

/**
 * Datos para registro público (siempre crea usuario con rol "patient")
 */
export interface RegisterInput {
  email: string;
  password: string;
  full_name: string;
  cedula: string;
  phone?: string;
  whatsapp?: string;
}

/**
 * Resultado de login exitoso
 */
export interface LoginResult {
  user: AuthUser;
  access_token: string;
  refresh_token: string;
  expires_in: number; // segundos
}

/**
 * Datos para cambio de contraseña
 */
export interface ChangePasswordInput {
  user_id: string;
  current_password: string;
  new_password: string;
}

/**
 * Resultado de verificación de token
 */
export interface TokenVerificationResult {
  valid: boolean;
  user?: AuthUser;
  error?: string;
}

/**
 * Configuración de JWT
 */
export interface JwtConfig {
  accessSecret: string;
  refreshSecret: string;
  accessExpiresIn: string;
  refreshExpiresIn: string;
}