import { WhatsAppService } from './whatsapp.service';
import type { IWhatsAppConfigRepository, StoredWhatsAppConfig } from './whatsapp.repository.interface';
import type { INotificationRepository } from '../notifications/notifications.repository.interface';
import type { IPatientRepository } from '../patients/patients.repository.interface';
import type { IWhatsAppProvider } from './whatsapp.types';

function makeStored(overrides: Partial<StoredWhatsAppConfig> = {}): StoredWhatsAppConfig {
  return {
    id: 1,
    mode: 'mock',
    api_url: 'https://graph.facebook.com/v18.0',
    phone_number_id: '',
    access_token_encrypted: null,
    verify_token: '',
    default_language: 'es_VE',
    is_enabled: true,
    updated_by: null,
    created_at: new Date(),
    updated_at: new Date(),
    ...overrides,
  };
}

describe('WhatsAppService', () => {
  function setup(options: {
    stored?: StoredWhatsAppConfig | null;
    provider?: IWhatsAppProvider;
    env?: Record<string, string>;
  } = {}) {
    let currentStored: StoredWhatsAppConfig | null =
      options.stored === undefined ? makeStored() : options.stored;
    const configRepo: jest.Mocked<IWhatsAppConfigRepository> = {
      get: jest.fn().mockImplementation(async () => currentStored),
      upsert: jest.fn().mockImplementation(async (input) => {
        currentStored = { ...makeStored(), ...input, created_at: new Date(), updated_at: new Date() };
        return currentStored;
      }),
    };
    const createdLogs: any[] = [];
    const notificationRepo: jest.Mocked<INotificationRepository> = {
      createTemplate: jest.fn(),
      getTemplate: jest.fn(),
      getTemplateByNameAndChannel: jest.fn(),
      listTemplates: jest.fn(),
      findByProviderMessageId: jest.fn().mockImplementation(async (messageId: string) =>
        createdLogs.find((log) => log.provider_message_id === messageId) ?? null
      ),
      createLog: jest.fn().mockImplementation(async (input) => {
        const log = {
          id: `log-${createdLogs.length + 1}`,
          ...input,
          status: 'pending' as const,
          created_at: new Date(),
        };
        createdLogs.push(log);
        return log;
      }),
      getLog: jest.fn(),
      listLogs: jest.fn(),
      updateLogStatus: jest.fn().mockImplementation(async (id, status, providerMessageId) => {
        const log = createdLogs.find((entry) => entry.id === id);
        if (log) {
          log.status = status;
          if (providerMessageId) log.provider_message_id = providerMessageId;
        }
      }),
    };
    const patientRepo: jest.Mocked<IPatientRepository> = {
      findById: jest.fn().mockResolvedValue({ consent_whatsapp: true }),
    } as any;
    const provider: IWhatsAppProvider = options.provider ?? {
      sendTemplate: jest.fn().mockResolvedValue({ success: true, messageId: 'wamid.TEST_1', mode: 'mock' }),
      sendText: jest.fn().mockResolvedValue({ success: true, messageId: 'wamid.TEST_2', mode: 'mock' }),
    };
    const env = {
      WHATSAPP_API_URL: 'https://graph.facebook.com/v18.0',
      WHATSAPP_PHONE_NUMBER_ID: '',
      WHATSAPP_ACCESS_TOKEN: '',
      WHATSAPP_VERIFY_TOKEN: '',
      WHATSAPP_APP_SECRET: '',
      ENCRYPTION_KEY: 'clave-de-prueba-para-cifrado',
      ...options.env,
    };
    const service = new WhatsAppService(configRepo, notificationRepo, patientRepo, env, () => provider);
    return { service, configRepo, notificationRepo, patientRepo, provider };
  }

  it('expone el estado sin revelar el token de acceso', async () => {
    const { service } = setup({
      stored: makeStored({ access_token_encrypted: 'cifrado', phone_number_id: '123456789' }),
    });
    const status = await service.getStatus();
    expect(status.mode).toBe('mock');
    expect(status.access_token_configured).toBe(true);
    expect(status.phone_number_id).toBe('123456789');
    expect(status).not.toHaveProperty('access_token');
    expect(status).not.toHaveProperty('access_token_encrypted');
  });

  it('cifra el access token al guardarlo y lo desencripta al construir el proveedor', async () => {
    const sent: any[] = [];
    const provider: IWhatsAppProvider = {
      sendTemplate: async (input) => {
        sent.push(input);
        return { success: true, messageId: 'wamid.LIVE_1', mode: 'live' };
      },
      sendText: jest.fn(),
    };
    let capturedEffective: any;
    const { service, configRepo } = setup({
      stored: makeStored({ mode: 'mock' }),
      provider,
    });
    (service as any).providerFactory = (effective: any) => {
      capturedEffective = effective;
      return provider;
    };

    const updated = await service.updateConfig(
      {
        mode: 'live',
        phoneNumberId: '987654321',
        accessToken: 'EAAG-token-super-secreto',
        verifyToken: 'verify-123456',
      },
      'user-1'
    );
    expect(updated.error).toBeUndefined();
    const persisted = configRepo.upsert.mock.calls[0][0];
    expect(persisted.access_token_encrypted).not.toContain('EAAG-token-super-secreto');
    expect(persisted.access_token_encrypted).toMatch(/^[A-Za-z0-9+/=]+:[A-Za-z0-9+/=]+:[A-Za-z0-9+/=]+$/);

    await service.sendTemplate({ to: '04121234567', templateName: 'appointment_confirmation' });
    expect(capturedEffective.accessToken).toBe('EAAG-token-super-secreto');
    expect(capturedEffective.phoneNumberId).toBe('987654321');
  });

  it('registra el log y actualiza su estado al enviar una plantilla', async () => {
    const { service, notificationRepo } = setup();
    const result = await service.sendTemplate({
      to: '04121234567',
      templateName: 'appointment_confirmation',
      parameters: ['Juan'],
      patientId: 'pat-1',
    });
    expect(result.success).toBe(true);
    expect(result.messageId).toBe('wamid.TEST_1');
    expect(notificationRepo.createLog).toHaveBeenCalledWith(
      expect.objectContaining({
        channel: 'whatsapp',
        recipient: '584121234567',
        patient_id: 'pat-1',
      })
    );
    expect(notificationRepo.updateLogStatus).toHaveBeenCalledWith('log-1', 'sent', 'wamid.TEST_1', 'mock');
  });

  it('rechaza el envío si el paciente no dio consentimiento para WhatsApp', async () => {
    const { service, patientRepo, notificationRepo } = setup();
    patientRepo.findById.mockResolvedValue({ consent_whatsapp: false } as any);
    const result = await service.sendTemplate({
      to: '04121234567',
      templateName: 'appointment_confirmation',
      patientId: 'pat-1',
    });
    expect(result.success).toBe(false);
    expect(result.error).toContain('consentimiento');
    expect(notificationRepo.createLog).not.toHaveBeenCalled();
  });

  it('registra fallos de la API en notification_logs', async () => {
    const provider: IWhatsAppProvider = {
      sendTemplate: jest.fn().mockResolvedValue({ success: false, error: 'Token inválido', mode: 'live' }),
      sendText: jest.fn(),
    };
    const { service, notificationRepo } = setup({ provider });
    const result = await service.sendTemplate({ to: '04121234567', templateName: 'appointment_confirmation' });
    expect(result.success).toBe(false);
    expect(notificationRepo.updateLogStatus).toHaveBeenCalledWith('log-1', 'failed', undefined, 'live', 'Token inválido');
  });

  it('actualiza los estados de los logs a partir de un webhook', async () => {
    const { service, notificationRepo } = setup();
    await service.sendTemplate({ to: '04121234567', templateName: 'appointment_confirmation' });
    (notificationRepo.updateLogStatus as jest.Mock).mockClear();
    const result = await service.handleWebhookStatuses([
      { messageId: 'wamid.TEST_1', status: 'delivered', timestamp: '1766840400' },
      { messageId: 'wamid.DESCONOCIDO', status: 'read' },
    ]);
    expect(result.updated).toBe(1);
    expect(notificationRepo.updateLogStatus).toHaveBeenCalledTimes(1);
    expect(notificationRepo.updateLogStatus).toHaveBeenCalledWith(
      'log-1',
      'delivered',
      undefined,
      'delivered'
    );
  });

  it('verifica el challenge del webhook contra el verify_token configurado', async () => {
    const { service } = setup({ stored: makeStored({ verify_token: 'mi-verify-token' }) });
    expect(await service.verifyWebhook('subscribe', 'mi-verify-token', 'challenge-123')).toBe('challenge-123');
    expect(await service.verifyWebhook('subscribe', 'incorrecto', 'challenge-123')).toBeNull();
    expect(await service.verifyWebhook('otro', 'mi-verify-token', 'challenge-123')).toBeNull();
  });

  it('bloquea el envío cuando la integración está deshabilitada', async () => {
    const { service, notificationRepo } = setup({ stored: makeStored({ is_enabled: false }) });
    const result = await service.sendTemplate({ to: '04121234567', templateName: 'appointment_confirmation' });
    expect(result.success).toBe(false);
    expect(result.error).toContain('deshabilitada');
    expect(notificationRepo.createLog).not.toHaveBeenCalled();
  });
});
