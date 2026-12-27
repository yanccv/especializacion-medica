/**
 * Proveedores del canal WhatsApp Business (Task 5.1)
 * Medical-System — Consultorio Médico Especializado (Venezuela)
 *
 * Principio DIP: define IWhatsAppProvider (en whatsapp.types.ts) e implementa
 * el cliente HTTP de Meta Cloud API y un proveedor simulado para desarrollo.
 * Principio OCP: se puede agregar otro proveedor (p. ej. proveedor autorizado
 * distinto de Meta) sin modificar el servicio.
 */

import { defaultHttpPost, HttpPostFn } from '../invoices/seniat.client';
import {
  IWhatsAppProvider,
  WhatsAppBusinessConfig,
  WhatsAppSendResult,
  WhatsAppTemplateSendInput,
  WhatsAppTextSendInput,
} from './whatsapp.types';
import {
  buildWhatsAppTemplatePayload,
  buildWhatsAppTextPayload,
  normalizeWhatsAppRecipient,
  parseWhatsAppApiResponse,
  validateWhatsAppTemplateName,
} from './whatsapp.validation';

export class WhatsAppCloudApiProvider implements IWhatsAppProvider {
  private readonly endpoint: string;
  private readonly transport: HttpPostFn;
  private readonly timeoutMs: number;

  constructor(
    private readonly settings: WhatsAppBusinessConfig,
    transport?: HttpPostFn,
    timeoutMs = 15000
  ) {
    this.endpoint = `${settings.apiUrl.replace(/\/+$/, '')}/${encodeURIComponent(settings.phoneNumberId)}/messages`;
    this.transport = transport ?? defaultHttpPost;
    this.timeoutMs = timeoutMs;
  }

  private async post(payload: Record<string, unknown>): Promise<WhatsAppSendResult> {
    try {
      const response = await this.transport(
        this.endpoint,
        JSON.stringify(payload),
        {
          Authorization: `Bearer ${this.settings.accessToken}`,
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        this.timeoutMs
      );
      return parseWhatsAppApiResponse(response.status, response.body);
    } catch (error: any) {
      return {
        success: false,
        error: `Error de comunicación con WhatsApp Business API: ${error?.message || 'desconocido'}`,
        mode: 'live',
      };
    }
  }

  async sendTemplate(input: WhatsAppTemplateSendInput): Promise<WhatsAppSendResult> {
    try {
      const payload = buildWhatsAppTemplatePayload({
        to: input.to,
        templateName: input.templateName,
        languageCode: input.languageCode ?? this.settings.defaultLanguage,
        parameters: input.parameters,
      });
      return await this.post(payload);
    } catch (error: any) {
      return { success: false, error: error?.message || 'Plantilla inválida', mode: 'live' };
    }
  }

  async sendText(input: WhatsAppTextSendInput): Promise<WhatsAppSendResult> {
    try {
      return await this.post(buildWhatsAppTextPayload(input));
    } catch (error: any) {
      return { success: false, error: error?.message || 'Mensaje inválido', mode: 'live' };
    }
  }
}

/** Proveedor simulado para desarrollo y pruebas; valida las mismas reglas de entrada. */
export class MockWhatsAppProvider implements IWhatsAppProvider {
  private validateTemplate(input: WhatsAppTemplateSendInput): string | undefined {
    const recipient = normalizeWhatsAppRecipient(input.to);
    if (recipient.error) return recipient.error;
    return validateWhatsAppTemplateName(input.templateName).error;
  }

  async sendTemplate(input: WhatsAppTemplateSendInput): Promise<WhatsAppSendResult> {
    const error = this.validateTemplate(input);
    if (error) return { success: false, error, mode: 'mock' };
    return {
      success: true,
      messageId: `wamid.MOCK_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
      mode: 'mock',
    };
  }

  async sendText(input: WhatsAppTextSendInput): Promise<WhatsAppSendResult> {
    try {
      buildWhatsAppTextPayload(input);
      return {
        success: true,
        messageId: `wamid.MOCK_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
        mode: 'mock',
      };
    } catch (error: any) {
      return { success: false, error: error?.message || 'Mensaje inválido', mode: 'mock' };
    }
  }
}

/** Fábrica: usa la API real solo si el modo es live y hay credenciales completas. */
export function createWhatsAppProvider(
  settings: WhatsAppBusinessConfig,
  transport?: HttpPostFn
): IWhatsAppProvider {
  if (
    settings.mode === 'live' &&
    settings.phoneNumberId &&
    settings.accessToken &&
    settings.apiUrl
  ) {
    return new WhatsAppCloudApiProvider(settings, transport);
  }
  return new MockWhatsAppProvider();
}
