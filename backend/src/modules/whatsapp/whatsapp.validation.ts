/**
 * Validación pura y constructores de payload para WhatsApp Business Cloud API
 * Medical-System — Consultorio Médico Especializado (Venezuela)
 *
 * Principio SRP: solo transforma/valida datos, sin I/O ni efectos secundarios.
 * Referencia: Meta Cloud API /{PHONE_NUMBER_ID}/messages
 */

import { createHmac, timingSafeEqual } from 'crypto';
import {
  WhatsAppConfigInput,
  WhatsAppBusinessConfig,
  WhatsAppStatusUpdate,
} from './whatsapp.types';

/** Normaliza teléfonos venezolanos y E.164 internacionales a dígitos sin "+". */
export function normalizeWhatsAppRecipient(raw: string): { e164?: string; error?: string } {
  const digits = String(raw ?? '').replace(/[\s\-()+.]/g, '');
  let normalized: string | undefined;

  if (/^04\d{9}$/.test(digits)) {
    // 04121234567 -> 584121234567 (móvil venezolano)
    normalized = `58${digits.slice(1)}`;
  } else if (/^58\d{10}$/.test(digits)) {
    normalized = digits;
  } else if (/^4\d{9}$/.test(digits)) {
    // 4121234567 -> 584121234567
    normalized = `58${digits}`;
  } else if (/^[1-9]\d{7,14}$/.test(digits)) {
    normalized = digits;
  }

  if (!normalized) {
    return { error: 'Número de WhatsApp inválido; use el formato +58XXXXXXXXXX o 04XXXXXXXXX' };
  }
  return { e164: normalized };
}

/** Los nombres de plantilla de Meta solo admiten [a-z0-9_] y máximo 80 caracteres. */
export function validateWhatsAppTemplateName(name: string): { valid?: boolean; error?: string } {
  const value = String(name ?? '').trim();
  if (!/^[a-z0-9_]{1,80}$/.test(value)) {
    return { error: 'Nombre de plantilla inválido; solo minúsculas, números y guion bajo (máx. 80)' };
  }
  return { valid: true };
}

export function normalizeWhatsAppTemplateParameters(
  parameters?: unknown
): { parameters?: string[]; error?: string } {
  if (parameters === undefined || parameters === null) return { parameters: [] };
  if (!Array.isArray(parameters)) return { error: 'Los parámetros de la plantilla deben ser una lista' };
  if (parameters.length > 10) return { error: 'Una plantilla admite máximo 10 parámetros' };

  const result: string[] = [];
  for (const value of parameters) {
    if (value === null || value === undefined) return { error: 'Los parámetros no pueden estar vacíos' };
    const text = String(value).trim();
    if (!text || [...text].some((ch) => ch.charCodeAt(0) < 32)) {
      return { error: 'Los parámetros deben ser texto sin caracteres de control' };
    }
    if (text.length > 1024) return { error: 'Cada parámetro admite máximo 1024 caracteres' };
    result.push(text);
  }
  return { parameters: result };
}

export function buildWhatsAppTemplatePayload(input: {
  to: string;
  templateName: string;
  languageCode?: string;
  parameters?: Array<string | number>;
}): Record<string, unknown> {
  const recipient = normalizeWhatsAppRecipient(input.to);
  if (recipient.error) throw new Error(recipient.error);

  const template = validateWhatsAppTemplateName(input.templateName);
  if (template.error) throw new Error(template.error);

  const languageCode = input.languageCode?.trim() || 'es_VE';
  if (!/^[a-z]{2}(_[A-Z]{2})?$/.test(languageCode)) {
    throw new Error('Código de idioma inválido (ej. es_VE o en)');
  }

  const params = normalizeWhatsAppTemplateParameters(input.parameters);
  if (params.error) throw new Error(params.error);

  const payload: Record<string, unknown> = {
    messaging_product: 'whatsapp',
    to: recipient.e164,
    type: 'template',
    template: {
      name: input.templateName.trim(),
      language: { code: languageCode },
    },
  };

  if (params.parameters && params.parameters.length > 0) {
    (payload.template as Record<string, unknown>).components = [
      {
        type: 'body',
        parameters: params.parameters.map((text) => ({ type: 'text', text })),
      },
    ];
  }
  return payload;
}

export function buildWhatsAppTextPayload(input: {
  to: string;
  body: string;
}): Record<string, unknown> {
  const recipient = normalizeWhatsAppRecipient(input.to);
  if (recipient.error) throw new Error(recipient.error);
  const body = String(input.body ?? '').trim();
  if (!body || body.length > 4096) {
    throw new Error('El mensaje de texto debe tener entre 1 y 4096 caracteres');
  }
  return {
    messaging_product: 'whatsapp',
    to: recipient.e164,
    type: 'text',
    text: { preview_url: false, body },
  };
}

/** Interpreta la respuesta JSON de /messages de Meta. */
export function parseWhatsAppApiResponse(status: number, body: string): {
  success: boolean;
  messageId?: string;
  error?: string;
  mode: 'live';
} {
  let parsed: any;
  try {
    parsed = JSON.parse(body);
  } catch {
    return {
      success: false,
      error: `Respuesta inválida de WhatsApp Business API (HTTP ${status})`,
      mode: 'live',
    };
  }

  if (status >= 200 && status < 300) {
    const messageId = parsed?.messages?.[0]?.id;
    if (!messageId) {
      return { success: false, error: 'WhatsApp Business API no devolvió un ID de mensaje', mode: 'live' };
    }
    return { success: true, messageId, mode: 'live' };
  }

  const apiError = parsed?.error;
  const detail = apiError?.message || `WhatsApp Business API respondió con HTTP ${status}`;
  return {
    success: false,
    error: apiError?.code ? `${detail} (código ${apiError.code})` : detail,
    mode: 'live',
  };
}

/** Valida los cambios de configuración antes de cifrar y persistir. */
export function validateWhatsAppConfigInput(
  input: WhatsAppConfigInput,
  current: WhatsAppBusinessConfig
): { effective?: WhatsAppBusinessConfig; error?: string } {
  const mode = input.mode ?? current.mode;
  if (mode !== 'mock' && mode !== 'live') {
    return { error: 'Modo inválido; use "mock" o "live"' };
  }

  const apiUrl = (input.apiUrl ?? current.apiUrl ?? '').trim().replace(/\/+$/, '');
  const phoneNumberId = (input.phoneNumberId ?? current.phoneNumberId ?? '').trim();
  const accessToken = input.accessToken !== undefined ? input.accessToken.trim() : current.accessToken;
  const verifyToken = (input.verifyToken ?? current.verifyToken ?? '').trim();
  const defaultLanguage = (input.defaultLanguage ?? current.defaultLanguage ?? 'es_VE').trim();
  const isEnabled = input.isEnabled ?? current.isEnabled ?? true;

  if (!/^https?:\/\/[^\s/]+(?:\/[^\s]*)?$/.test(apiUrl)) {
    return { error: 'URL de la API de Meta inválida' };
  }
  if (mode === 'live' && !apiUrl.startsWith('https://')) {
    return { error: 'La API de Meta requiere HTTPS en modo live' };
  }
  if (!/^[a-z]{2}(_[A-Z]{2})?$/.test(defaultLanguage)) {
    return { error: 'Código de idioma inválido (ej. es_VE o en)' };
  }
  if (verifyToken && verifyToken.length < 6) {
    return { error: 'El verify token debe tener al menos 6 caracteres' };
  }
  if (mode === 'live') {
    if (!/^[A-Za-z0-9_-]{5,100}$/.test(phoneNumberId)) {
      return { error: 'El Phone Number ID de Meta es requerido en modo live' };
    }
    if (accessToken.length < 10) {
      return { error: 'El Access Token de Meta es requerido en modo live' };
    }
    if (!verifyToken) {
      return { error: 'El Verify Token es requerido para validar el webhook en modo live' };
    }
  }

  return {
    effective: {
      mode,
      apiUrl,
      phoneNumberId,
      accessToken,
      verifyToken,
      appSecret: current.appSecret,
      defaultLanguage,
      isEnabled,
    },
  };
}

/** Extrae actualizaciones de estado de un payload de webhook de Meta. */
export function parseWhatsAppWebhookPayload(payload: any): WhatsAppStatusUpdate[] {
  const updates: WhatsAppStatusUpdate[] = [];
  const entries = Array.isArray(payload?.entry) ? payload.entry : [];
  for (const entry of entries) {
    const changes = Array.isArray(entry?.changes) ? entry.changes : [];
    for (const change of changes) {
      const statuses = Array.isArray(change?.value?.statuses) ? change.value.statuses : [];
      for (const item of statuses) {
        if (!item?.id || !['sent', 'delivered', 'read', 'failed'].includes(item.status)) continue;
        updates.push({
          messageId: String(item.id),
          status: item.status,
          timestamp: item.timestamp ? String(item.timestamp) : undefined,
          errorCode: item.error?.code ? Number(item.error.code) : undefined,
          errorTitle: item.error?.title ? String(item.error.title) : undefined,
        });
      }
    }
  }
  return updates;
}

/** Valida la cabecera X-Hub-Signature-256 de Meta (HMAC-SHA256 sobre el body crudo). */
export function verifyWhatsAppWebhookSignature(
  rawBody: string,
  signatureHeader: string | undefined,
  appSecret: string
): boolean {
  if (!appSecret || !signatureHeader || !signatureHeader.startsWith('sha256=')) return false;
  const expected = createHmac('sha256', appSecret).update(rawBody).digest('hex');
  const received = signatureHeader.slice('sha256='.length);
  if (expected.length !== received.length) return false;
  return timingSafeEqual(Buffer.from(expected, 'utf8'), Buffer.from(received, 'utf8'));
}
