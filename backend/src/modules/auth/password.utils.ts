/**
 * Utilidades de contraseña — bcryptjs
 * Medical-System — Consultorio Médico Especializado (Venezuela)
 */

import bcrypt from 'bcryptjs';

/**
 * Configuración de rondas de sal para bcrypt
 * Valor por defecto: 12 (seguro para producción)
 */
export const BCRYPT_SALT_ROUNDS = 12;

/**
 * Genera el hash de una contraseña plana
 * @param password - Contraseña en texto plano
 * @param saltRounds - Número de rondas de sal (por defecto 12)
 * @returns Hash de la contraseña listo para almacenar en BD
 */
export async function hashPassword(
  password: string,
  saltRounds: number = BCRYPT_SALT_ROUNDS
): Promise<string> {
  if (!password || password.length < 6) {
    throw new Error('La contraseña debe tener al menos 6 caracteres');
  }
  const salt = await bcrypt.genSalt(saltRounds);
  return bcrypt.hash(password, salt);
}

/**
 * Compara una contraseña plana con su hash almacenado
 * @param password - Contraseña en texto plano
 * @param hashedPassword - Hash almacenado en la base de datos
 * @returns true si coinciden, false en caso contrario
 */
export async function comparePassword(
  password: string,
  hashedPassword: string
): Promise<boolean> {
  return bcrypt.compare(password, hashedPassword);
}

/**
 * Valida que una contraseña cumpla con los requisitos mínimos
 * @param password - Contraseña a validar
 * @returns Objeto con boolean válido y mensaje de error (si aplica)
 */
export function validatePassword(password: string): {
  valid: boolean;
  error?: string;
} {
  if (!password) {
    return { valid: false, error: 'La contraseña es requerida' };
  }
  if (password.length < 6) {
    return {
      valid: false,
      error: 'La contraseña debe tener al menos 6 caracteres',
    };
  }
  if (password.length > 128) {
    return {
      valid: false,
      error: 'La contraseña no puede exceder 128 caracteres',
    };
  }
  return { valid: true };
}