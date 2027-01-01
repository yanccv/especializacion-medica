/**
 * Lógica pura del portal del paciente: validación, tokens de acceso y control
 * de intentos de ingreso.
 * Medical-System — Consultorio Médico Especializado (Venezuela)
 *
 * Principio SRP: sin acceso a BD ni a HTTP; todas las entradas se validan
 * explícitamente y el reloj puede inyectarse para pruebas determinísticas.
 */

import crypto from 'crypto';
import {
  NormalizedPortalLoginInput,
  PortalConsentUpdate,
} from './patient-portal.types';

const TOKEN_DOMAIN = 'medical-system:patient-portal:v1';
const ALLOWED_CONSENTS = ['consent_whatsapp', 'consent_marketing'] as const;

/**
 * Normaliza y valida cédula venezolana (V/E) y fecha de nacimiento.
 */
export function normalizePortalLoginInput(input: any): NormalizedPortalLoginInput {
  const rawType = typeof input?.cedula_type === 'string' ? input.cedula_type.trim().toUpperCase() : '';
  if (rawType !== 'V' && rawType !== 'E') {
    throw new Error('Tipo de cédula inválido (V o E)');
  }

  const rawNumber = typeof input?.cedula_number === 'string' ? input.cedula_number : '';
  const cedulaNumber = rawNumber.replace(/[.\s-]/g, '');
  if (!/^\d{6,12}$/.test(cedulaNumber)) {
    throw new Error('Número de cédula inválido');
  }

  const rawDate = typeof input?.birth_date === 'string' ? input.birth_date.trim() : '';
  if (!/^\d{4}-\d{2}-\d{2}$/.test(rawDate)) {
    throw new Error('Fecha de nacimiento inválida');
  }

  const [year, month, day] = rawDate.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day ||
    year < 1900 ||
    date.getTime() > Date.now()
  ) {
    throw new Error('Fecha de nacimiento inválida');
  }

  return {
    cedula_type: rawType,
    cedula_number: cedulaNumber,
    birth_date: rawDate,
  };
}

/**
 * Deriva una clave HMAC independiente del secreto JWT general.
 */
export function derivePortalSecret(secret: string): string {
  if (!secret) {
    throw new Error('Secreto del portal no configurado');
  }
  return crypto.createHash('sha256').update(`${TOKEN_DOMAIN}:${secret}`).digest('base64url');
}

function sign(data: string, secret: string): string {
  return crypto.createHmac('sha256', secret).update(data).digest('base64url');
}

function safeEqual(a: string, b: string): boolean {
  const aBuf = Buffer.from(a);
  const bBuf = Buffer.from(b);
  if (aBuf.length !== bBuf.length) return false;
  return crypto.timingSafeEqual(aBuf, bBuf);
}

/**
 * Crea un token opaco firmado con HMAC-SHA256 para un único paciente.
 */
export function createPortalAccessToken(
  patientId: string,
  secret: string,
  expiresInMs: number,
  now: number = Date.now()
): string {
  if (!patientId || !secret || expiresInMs <= 0) {
    throw new Error('No se pudo generar el token del portal');
  }
  const payload = Buffer.from(
    JSON.stringify({ id: patientId, exp: now + expiresInMs }),
    'utf8'
  ).toString('base64url');
  return `${payload}.${sign(payload, secret)}`;
}

/**
 * Verifica firma y expiración del token; devuelve null si es inválido.
 */
export function verifyPortalAccessToken(
  token: string,
  secret: string,
  now: number = Date.now()
): { patientId: string } | null {
  if (typeof token !== 'string' || !secret) return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;

  const [payload, signature] = parts;
  if (!payload || !signature || !safeEqual(signature, sign(payload, secret))) {
    return null;
  }

  try {
    const decoded = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    if (
      typeof decoded?.id !== 'string' ||
      decoded.id.length === 0 ||
      typeof decoded?.exp !== 'number' ||
      decoded.exp <= now
    ) {
      return null;
    }
    return { patientId: decoded.id };
  } catch {
    return null;
  }
}

/**
 * Acepta únicamente cambios explícitos a consentimientos revocables por el
 * paciente. El tratamiento de datos personales no puede modificarse aquí.
 */
export function normalizePortalConsentInput(input: any): PortalConsentUpdate {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    throw new Error('Se requiere al menos un consentimiento');
  }

  const result: PortalConsentUpdate = {};
  for (const key of Object.keys(input)) {
    if (!(ALLOWED_CONSENTS as readonly string[]).includes(key)) {
      throw new Error('Modificación de consentimiento no permitido desde el portal');
    }
    if (typeof input[key] !== 'boolean') {
      throw new Error('El valor del consentimiento debe ser booleano');
    }
    (result as any)[key] = input[key];
  }

  if (Object.keys(result).length === 0) {
    throw new Error('Se requiere al menos un consentimiento');
  }
  return result;
}

export interface PortalLoginRateLimiter {
  (key: string, now?: number): { allowed: boolean; retryAfterMs: number };
}

/**
 * Limitador en memoria de intentos de acceso al portal por IP + cédula.
 */
export function createPortalLoginRateLimiter(options: {
  windowMs: number;
  maxAttempts: number;
}): PortalLoginRateLimiter {
  const windowMs = options.windowMs > 0 ? options.windowMs : 60_000;
  const maxAttempts = options.maxAttempts > 0 ? options.maxAttempts : 5;
  const attempts = new Map<string, number[]>();

  return (key: string, now: number = Date.now()) => {
    const cutoff = now - windowMs;
    const timestamps = (attempts.get(key) || []).filter((ts) => ts > cutoff);

    if (timestamps.length >= maxAttempts) {
      attempts.set(key, timestamps);
      return {
        allowed: false,
        retryAfterMs: Math.max(1, timestamps[0] + windowMs - now),
      };
    }

    timestamps.push(now);
    attempts.set(key, timestamps);
    return { allowed: true, retryAfterMs: 0 };
  };
}
