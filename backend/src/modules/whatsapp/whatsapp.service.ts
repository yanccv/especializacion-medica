/**
 * Servicio de WhatsApp Business API (Task 5.1)
 * Medical-System — Consultorio Médico Especializado (Venezuela)
 *
 * Principio SRP: configura el canal, despacha mensajes y procesa webhooks.
 * Principio DIP: depende de repositorios y del proveedor mediante abstracciones.
 */

import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'crypto';
import { HttpPostFn } from '../invoices/seniat.client';
import { INotificationRepository } from '../notifications/notifications.repository.interface';
import { IPatientRepository } from '../patients/patients.repository.interface';
import { createWhatsAppProvider, WhatsAppCloudApiProvider } from './whatsapp.client';
import {
  IWhatsAppConfigRepository,
  StoredWhatsAppConfig,
} from './whatsapp.repository.interface';
import {
  IWhatsAppProvider,
  WhatsAppBusinessConfig,
  WhatsAppConfigInput,
  WhatsAppConfigStatus,
  WhatsAppSendResult,
  WhatsAppStatusUpdate,
  WhatsAppTemplateSendInput,
  WhatsAppTextSendInput,
} from './whatsapp.types';
import {
  normalizeWhatsAppRecipient,
  validateWhatsAppConfigInput,
  verifyWhatsAppWebhookSignature,
} from './whatsapp.validation';

export type WhatsAppProviderFactory = (
  settings: WhatsAppBusinessConfig,
  transport?: HttpPostFn
) => IWhatsAppProvider;

const DEFAULT_API_URL = 'https://graph.facebook.com/v18.0';
const DEFAULT_LANGUAGE = 'es_VE';

/** Ignora valores de ejemplo del .env (p. ej. tu_access_token). */
function envValue(value: string | undefined): string {
  const trimmed = (value ?? '').trim();
  return /^tu_|^cambiar_|^placeholder$/i.test(trimmed) ? '' : trimmed;
}

/** Cifra el token con AES-256-GCM usando ENCRYPTION_KEY del entorno. */
export function encryptWhatsAppSecret(plaintext: string, encryptionKey: string): string {
  const key = createHash('sha256').update(encryptionKey).digest();
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', key, iv);
  const encrypted = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return [iv.toString('base64'), tag.toString('base64'), encrypted.toString('base64')].join(':');
}

export function decryptWhatsAppSecret(payload: string, encryptionKey: string): string | null {
  try {
    const [ivB64, tagB64, dataB64] = payload.split(':');
    if (!ivB64 || !tagB64 || !dataB64) return null;
    const key = createHash('sha256').update(encryptionKey).digest();
    const decipher = createDecipheriv('aes-256-gcm', key, Buffer.from(ivB64, 'base64'));
    decipher.setAuthTag(Buffer.from(tagB64, 'base64'));
    return Buffer.concat([
      decipher.update(Buffer.from(dataB64, 'base64')),
      decipher.final(),
    ]).toString('utf8');
  } catch {
    return null;
  }
}

export class WhatsAppService {
  constructor(
    private readonly configRepository: IWhatsAppConfigRepository,
    private readonly notificationRepository: INotificationRepository,
    private readonly patientRepository: IPatientRepository,
    private readonly env: Record<string, string | undefined> = process.env,
    private readonly providerFactory: WhatsAppProviderFactory = createWhatsAppProvider,
    private readonly transport?: HttpPostFn
  ) {}

  private encryptionKey(): string {
    return this.env.ENCRYPTION_KEY || 'medical-system-default-key';
  }

  /** Combina la configuración guardada en BD con los valores de entorno. */
  private async loadEffective(): Promise<{
    settings: WhatsAppBusinessConfig;
    stored: StoredWhatsAppConfig | null;
  }> {
    const stored = await this.configRepository.get();
    const envToken = envValue(this.env.WHATSAPP_ACCESS_TOKEN);
    const accessToken =
      (stored?.access_token_encrypted
        ? decryptWhatsAppSecret(stored.access_token_encrypted, this.encryptionKey()) || ''
        : '') || envToken;

    const settings: WhatsAppBusinessConfig = {
      mode: stored?.mode ?? (envToken && envValue(this.env.WHATSAPP_PHONE_NUMBER_ID) ? 'live' : 'mock'),
      apiUrl: (stored?.api_url || envValue(this.env.WHATSAPP_API_URL) || DEFAULT_API_URL).replace(/\/+$/, ''),
      phoneNumberId: stored?.phone_number_id || envValue(this.env.WHATSAPP_PHONE_NUMBER_ID),
      accessToken,
      verifyToken: stored?.verify_token || envValue(this.env.WHATSAPP_VERIFY_TOKEN),
      appSecret: envValue(this.env.WHATSAPP_APP_SECRET),
      defaultLanguage: stored?.default_language || DEFAULT_LANGUAGE,
      isEnabled: stored?.is_enabled ?? true,
    };
    return { settings, stored };
  }

  /** Estado público para el panel administrativo (sin secretos). */
  async getStatus(): Promise<WhatsAppConfigStatus> {
    const { settings, stored } = await this.loadEffective();
    const provider = this.providerFactory(settings, this.transport);
    const effective_mode: WhatsAppConfigStatus['effective_mode'] = !settings.isEnabled
      ? 'disabled'
      : provider instanceof WhatsAppCloudApiProvider
        ? 'live'
        : 'mock';

    return {
      mode: settings.mode,
      effective_mode,
      api_url: settings.apiUrl,
      phone_number_id: settings.phoneNumberId,
      verify_token_configured: Boolean(settings.verifyToken),
      access_token_configured: Boolean(settings.accessToken || stored?.access_token_encrypted),
      app_secret_configured: Boolean(settings.appSecret),
      default_language: settings.defaultLanguage,
      is_enabled: settings.isEnabled,
      source: stored ? 'database' : 'environment',
      updated_at: stored?.updated_at ?? null,
    };
  }

  /** Valida, cifra y persiste la configuración del canal. */
  async updateConfig(
    input: WhatsAppConfigInput,
    updatedBy?: string
  ): Promise<{ status?: WhatsAppConfigStatus; error?: string }> {
    try {
      const { settings, stored } = await this.loadEffective();
      const validation = validateWhatsAppConfigInput(input, settings);
      if (validation.error || !validation.effective) {
        return { error: validation.error };
      }
      const effective = validation.effective;

      const hasNewToken = input.accessToken !== undefined && input.accessToken.trim().length > 0;
      const access_token_encrypted = hasNewToken
        ? encryptWhatsAppSecret(input.accessToken!.trim(), this.encryptionKey())
        : stored?.access_token_encrypted ?? null;

      await this.configRepository.upsert({
        mode: effective.mode,
        api_url: effective.apiUrl,
        phone_number_id: effective.phoneNumberId,
        access_token_encrypted,
        verify_token: effective.verifyToken,
        default_language: effective.defaultLanguage,
        is_enabled: effective.isEnabled,
        updated_by: updatedBy ?? null,
      });
      return { status: await this.getStatus() };
    } catch (error: any) {
      return { error: error?.message || 'No se pudo guardar la configuración de WhatsApp' };
    }
  }

  /** Valida el challenge GET del webhook de Meta. */
  async verifyWebhook(
    mode: string | undefined,
    token: string | undefined,
    challenge: string | undefined
  ): Promise<string | null> {
    const { settings } = await this.loadEffective();
    if (mode !== 'subscribe' || !settings.verifyToken || token !== settings.verifyToken) {
      return null;
    }
    return challenge ?? null;
  }

  /** Valida la firma HMAC-SHA256 del webhook cuando WHATSAPP_APP_SECRET está configurado. */
  verifyWebhookSignature(rawBody: string, signatureHeader: string | undefined): boolean {
    return verifyWhatsAppWebhookSignature(rawBody, signatureHeader, envValue(this.env.WHATSAPP_APP_SECRET));
  }

  /** Valida el token de webhook pasado como query param (fallback sin app secret). */
  async isWebhookTokenValid(token: string | undefined): Promise<boolean> {
    if (!token) return false;
    const { settings } = await this.loadEffective();
    return Boolean(settings.verifyToken) && token === settings.verifyToken;
  }

  /** Actualiza notification_logs a partir de los estados reportados por Meta. */
  async handleWebhookStatuses(updates: WhatsAppStatusUpdate[]): Promise<{ updated: number }> {
    let updated = 0;
    for (const item of updates) {
      const log = await this.notificationRepository.findByProviderMessageId(item.messageId);
      if (!log) continue;
      if (item.status === 'failed') {
        await this.notificationRepository.updateLogStatus(
          log.id,
          'failed',
          undefined,
          'failed',
          item.errorTitle ? `Meta: ${item.errorTitle}${item.errorCode ? ` (${item.errorCode})` : ''}` : 'Entrega fallida'
        );
      } else {
        await this.notificationRepository.updateLogStatus(log.id, item.status, undefined, item.status);
      }
      updated++;
    }
    return { updated };
  }

  private async dispatch(
    input: WhatsAppTemplateSendInput | WhatsAppTextSendInput,
    send: (provider: IWhatsAppProvider) => Promise<WhatsAppSendResult>
  ): Promise<WhatsAppSendResult> {
    const { settings } = await this.loadEffective();
    if (!settings.isEnabled) {
      return { success: false, error: 'La integración de WhatsApp Business está deshabilitada' };
    }

    const patientId = 'patientId' in input ? input.patientId : undefined;
    if (patientId) {
      const patient = await this.patientRepository.findById(patientId);
      if (patient && patient.consent_whatsapp === false) {
        return { success: false, error: 'El paciente no ha dado consentimiento para WhatsApp' };
      }
    }

    const provider = this.providerFactory(settings, this.transport);
    const log = await this.notificationRepository.createLog({
      patient_id: patientId,
      appointment_id: 'appointmentId' in input ? input.appointmentId : undefined,
      invoice_id: 'invoiceId' in input ? input.invoiceId : undefined,
      prescription_id: 'prescriptionId' in input ? input.prescriptionId : undefined,
      channel: 'whatsapp',
      recipient: normalizeWhatsAppRecipient(input.to).e164 ?? input.to,
      body: 'body' in input ? input.body : `Plantilla: ${input.templateName}`,
    });

    const result = await send(provider);
    if (result.success) {
      await this.notificationRepository.updateLogStatus(
        log.id,
        'sent',
        result.messageId,
        result.mode
      );
    } else {
      await this.notificationRepository.updateLogStatus(
        log.id,
        'failed',
        undefined,
        result.mode,
        result.error
      );
    }
    return { ...result, logId: log.id };
  }

  /** Envía una plantilla aprobada de WhatsApp Business. */
  async sendTemplate(input: WhatsAppTemplateSendInput): Promise<WhatsAppSendResult> {
    return this.dispatch(input, (provider) => provider.sendTemplate(input));
  }

  /** Envía un mensaje de texto (uso restringido a pruebas de conexión). */
  async sendText(input: WhatsAppTextSendInput): Promise<WhatsAppSendResult> {
    return this.dispatch(input, (provider) => provider.sendText(input));
  }
}
