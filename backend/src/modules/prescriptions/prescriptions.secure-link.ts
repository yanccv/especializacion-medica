/**
 * Enlace seguro para descarga de recetas (token firmado HMAC).
 * Medical-System — Consultorio Médico Especializado (Venezuela)
 *
 * Principio SRP: solo crea y verifica tokens de acceso temporal a una receta.
 * No accede a BD ni conoce HTTP.
 */

import crypto from 'crypto';

export interface PrescriptionAccessTokenPayload {
  prescriptionId: string;
}

function base64urlEncode(input: string | Buffer): string {
  const buf = Buffer.isBuffer(input) ? input : Buffer.from(input, 'utf8');
  return buf.toString('base64url');
}

function base64urlDecode(input: string): Buffer {
  return Buffer.from(input, 'base64url');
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

export function createPrescriptionAccessToken(
  prescriptionId: string,
  secret: string,
  expiresInMs: number,
  now: number = Date.now()
): string {
  const payload = JSON.stringify({
    id: prescriptionId,
    exp: now + expiresInMs,
  });
  const encoded = base64urlEncode(payload);
  const signature = sign(encoded, secret);
  return `${encoded}.${signature}`;
}

export function verifyPrescriptionAccessToken(
  token: string,
  secret: string,
  now: number = Date.now()
): PrescriptionAccessTokenPayload | null {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, signature] = parts;
  if (!encoded || !signature) return null;

  const expected = sign(encoded, secret);
  if (!safeEqual(signature, expected)) return null;

  try {
    const payload = JSON.parse(base64urlDecode(encoded).toString('utf8')) as {
      id?: unknown;
      exp?: unknown;
    };
    if (typeof payload.id !== 'string' || !payload.id) return null;
    if (typeof payload.exp !== 'number' || !Number.isFinite(payload.exp)) return null;
    if (now > payload.exp) return null;
    return { prescriptionId: payload.id };
  } catch {
    return null;
  }
}
