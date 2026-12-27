import { WhatsAppCloudApiProvider, MockWhatsAppProvider, createWhatsAppProvider } from './whatsapp.client';
import type { WhatsAppBusinessConfig } from './whatsapp.types';

const baseConfig: WhatsAppBusinessConfig = {
  mode: 'live',
  apiUrl: 'https://graph.facebook.com/v18.0',
  phoneNumberId: '123456789',
  accessToken: 'EAAG-token-de-prueba',
  verifyToken: 'verify-token',
  appSecret: 'app-secret',
  defaultLanguage: 'es_VE',
  isEnabled: true,
};

describe('WhatsAppCloudApiProvider', () => {
  it('envía una plantilla al endpoint de Meta con el token Bearer y devuelve el wamid', async () => {
    const transport = jest.fn().mockResolvedValue({
      status: 200,
      body: JSON.stringify({ messages: [{ id: 'wamid.LIVE_1' }] }),
    });
    const provider = new WhatsAppCloudApiProvider(baseConfig, transport);

    const result = await provider.sendTemplate({
      to: '04121234567',
      templateName: 'appointment_confirmation',
      parameters: ['Juan', 'Dra. López'],
    });

    expect(result).toEqual({ success: true, messageId: 'wamid.LIVE_1', mode: 'live' });
    expect(transport).toHaveBeenCalledTimes(1);
    const [url, body, headers, timeoutMs] = transport.mock.calls[0];
    expect(url).toBe('https://graph.facebook.com/v18.0/123456789/messages');
    expect(headers.Authorization).toBe('Bearer EAAG-token-de-prueba');
    expect(headers['Content-Type']).toBe('application/json');
    expect(timeoutMs).toBeGreaterThan(0);
    expect(JSON.parse(body)).toEqual({
      messaging_product: 'whatsapp',
      to: '584121234567',
      type: 'template',
      template: {
        name: 'appointment_confirmation',
        language: { code: 'es_VE' },
        components: [
          {
            type: 'body',
            parameters: [
              { type: 'text', text: 'Juan' },
              { type: 'text', text: 'Dra. López' },
            ],
          },
        ],
      },
    });
  });

  it('no llama a la API si el destinatario o la plantilla son inválidos', async () => {
    const transport = jest.fn();
    const provider = new WhatsAppCloudApiProvider(baseConfig, transport);
    const result = await provider.sendTemplate({ to: '123', templateName: 'Invalid Name' });
    expect(result.success).toBe(false);
    expect(transport).not.toHaveBeenCalled();
  });

  it('reporta errores HTTP de Meta sin lanzar excepciones', async () => {
    const transport = jest.fn().mockResolvedValue({
      status: 401,
      body: JSON.stringify({ error: { message: 'Invalid OAuth access token', code: 190 } }),
    });
    const provider = new WhatsAppCloudApiProvider(baseConfig, transport);
    const result = await provider.sendTemplate({ to: '04121234567', templateName: 'appointment_confirmation' });
    expect(result.success).toBe(false);
    expect(result.error).toContain('Invalid OAuth access token');
  });

  it('envía mensajes de texto para pruebas de conexión', async () => {
    const transport = jest.fn().mockResolvedValue({
      status: 200,
      body: JSON.stringify({ messages: [{ id: 'wamid.TEXT_1' }] }),
    });
    const provider = new WhatsAppCloudApiProvider(baseConfig, transport);
    const result = await provider.sendText({ to: '04121234567', body: 'Prueba de conexión' });
    expect(result.success).toBe(true);
    expect(JSON.parse(transport.mock.calls[0][1]).type).toBe('text');
  });
});

describe('MockWhatsAppProvider', () => {
  it('devuelve un wamid simulado y valida el destinatario', async () => {
    const provider = new MockWhatsAppProvider();
    const result = await provider.sendTemplate({ to: '04121234567', templateName: 'appointment_confirmation' });
    expect(result.success).toBe(true);
    expect(result.messageId).toMatch(/^wamid\.MOCK_/);
    expect(result.mode).toBe('mock');
    expect((await provider.sendText({ to: 'bad', body: 'hola' })).success).toBe(false);
  });
});

describe('createWhatsAppProvider', () => {
  it('usa el proveedor real solo en modo live con credenciales completas', () => {
    expect(createWhatsAppProvider(baseConfig)).toBeInstanceOf(WhatsAppCloudApiProvider);
    expect(createWhatsAppProvider({ ...baseConfig, mode: 'mock' })).toBeInstanceOf(MockWhatsAppProvider);
    expect(createWhatsAppProvider({ ...baseConfig, accessToken: '' })).toBeInstanceOf(MockWhatsAppProvider);
  });
});
