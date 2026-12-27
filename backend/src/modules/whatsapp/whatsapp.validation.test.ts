import {
  normalizeWhatsAppRecipient,
  validateWhatsAppTemplateName,
  normalizeWhatsAppTemplateParameters,
  buildWhatsAppTemplatePayload,
  buildWhatsAppTextPayload,
  parseWhatsAppApiResponse,
  validateWhatsAppConfigInput,
  parseWhatsAppWebhookPayload,
  verifyWhatsAppWebhookSignature,
} from './whatsapp.validation';

describe('normalizeWhatsAppRecipient', () => {
  it.each([
    ['04121234567', '584121234567'],
    ['+58 412-1234567', '584121234567'],
    ['584121234567', '584121234567'],
    ['4121234567', '584121234567'],
    ['+1 305 555 0100', '13055550100'],
  ])('normaliza %s a E.164 %s', (input, expected) => {
    const result = normalizeWhatsAppRecipient(input);
    expect(result.error).toBeUndefined();
    expect(result.e164).toBe(expected);
  });

  it.each(['', '123', '0412abc4567', '00000000000', '+', '1234567890123456'])(
    'rechaza el número inválido %s',
    (input) => {
      expect(normalizeWhatsAppRecipient(input).error).toBeDefined();
    }
  );
});

describe('validación de plantillas de WhatsApp Business', () => {
  it('acepta nombres de plantilla válidos en minúsculas', () => {
    expect(validateWhatsAppTemplateName('appointment_confirmation').error).toBeUndefined();
    expect(validateWhatsAppTemplateName('recordatorio_48h').error).toBeUndefined();
  });

  it('rechaza nombres de plantilla inválidos', () => {
    expect(validateWhatsAppTemplateName('').error).toBeDefined();
    expect(validateWhatsAppTemplateName('Plantilla Mayuscula').error).toBeDefined();
    expect(validateWhatsAppTemplateName('a'.repeat(81)).error).toBeDefined();
  });

  it('normaliza parámetros posicionales y rechaza entradas inválidas', () => {
    expect(normalizeWhatsAppTemplateParameters(['Juan', 48]).parameters).toEqual(['Juan', '48']);
    expect(normalizeWhatsAppTemplateParameters(undefined).parameters).toEqual([]);
    expect(normalizeWhatsAppTemplateParameters(new Array(11).fill('x')).error).toBeDefined();
    expect(normalizeWhatsAppTemplateParameters(['a'.repeat(1025)]).error).toBeDefined();
  });

  it('construye el payload oficial de Meta para plantillas con y sin parámetros', () => {
    const withoutParams = buildWhatsAppTemplatePayload({
      to: '04121234567',
      templateName: 'appointment_confirmation',
    });
    expect(withoutParams).toEqual({
      messaging_product: 'whatsapp',
      to: '584121234567',
      type: 'template',
      template: {
        name: 'appointment_confirmation',
        language: { code: 'es_VE' },
      },
    });

    const withParams = buildWhatsAppTemplatePayload({
      to: '+584121234567',
      templateName: 'appointment_reminder_48h',
      languageCode: 'es',
      parameters: ['Juan', 'Dra. López'],
    });
    expect(withParams).toEqual({
      messaging_product: 'whatsapp',
      to: '584121234567',
      type: 'template',
      template: {
        name: 'appointment_reminder_48h',
        language: { code: 'es' },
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

  it('construye el payload de mensaje de texto para pruebas', () => {
    expect(buildWhatsAppTextPayload({ to: '04121234567', body: 'Mensaje de prueba' })).toEqual({
      messaging_product: 'whatsapp',
      to: '584121234567',
      type: 'text',
      text: { preview_url: false, body: 'Mensaje de prueba' },
    });
  });
});

describe('parseWhatsAppApiResponse', () => {
  it('extrae el wamid de una respuesta exitosa de Meta', () => {
    expect(
      parseWhatsAppApiResponse(200, JSON.stringify({ messages: [{ id: 'wamid.ABC123' }] }))
    ).toEqual({ success: true, messageId: 'wamid.ABC123', mode: 'live' });
  });

  it('interpreta errores de la API de Meta', () => {
    const result = parseWhatsAppApiResponse(
      400,
      JSON.stringify({ error: { code: 131026, message: 'Message undeliverable' } })
    );
    expect(result.success).toBe(false);
    expect(result.error).toContain('Message undeliverable');
  });

  it('rechaza respuestas sin mensaje o no JSON', () => {
    expect(parseWhatsAppApiResponse(200, '{}').success).toBe(false);
    expect(parseWhatsAppApiResponse(500, 'Service Unavailable').success).toBe(false);
  });
});

describe('validateWhatsAppConfigInput', () => {
  const current = {
    mode: 'mock' as const,
    apiUrl: 'https://graph.facebook.com/v18.0',
    phoneNumberId: '',
    accessToken: '',
    verifyToken: '',
    defaultLanguage: 'es_VE',
    isEnabled: true,
  };

  it('permite guardar configuración en modo mock sin credenciales de Meta', () => {
    expect(validateWhatsAppConfigInput({ mode: 'mock', isEnabled: true }, current).error).toBeUndefined();
  });

  it('exige phone_number_id y access_token para pasar a modo live', () => {
    expect(validateWhatsAppConfigInput({ mode: 'live' }, current).error).toBeDefined();
    expect(
      validateWhatsAppConfigInput(
        {
          mode: 'live',
          phoneNumberId: '123456789',
          accessToken: 'EAAG...token-largo-de-meta',
          verifyToken: 'mi-token-de-verificacion',
        },
        current
      ).error
    ).toBeUndefined();
  });

  it('rechaza URL no HTTPS en modo live y códigos de idioma inválidos', () => {
    expect(
      validateWhatsAppConfigInput(
        {
          mode: 'live',
          apiUrl: 'http://inseguro.example.com',
          phoneNumberId: '123456789',
          accessToken: 'EAAG...token-largo-de-meta',
        },
        current
      ).error
    ).toBeDefined();
    expect(validateWhatsAppConfigInput({ defaultLanguage: 'espanol' }, current).error).toBeDefined();
  });
});

describe('parseWhatsAppWebhookPayload y firma', () => {
  it('extrae actualizaciones de estado de los webhooks de Meta', () => {
    const payload = {
      object: 'whatsapp_business_account',
      entry: [
        {
          changes: [
            {
              value: {
                statuses: [
                  { id: 'wamid.1', status: 'delivered', timestamp: '1766840400' },
                  { id: 'wamid.2', status: 'failed', error: { code: 131026, title: 'Undeliverable' } },
                ],
              },
            },
          ],
        },
      ],
    };
    expect(parseWhatsAppWebhookPayload(payload)).toEqual([
      { messageId: 'wamid.1', status: 'delivered', timestamp: '1766840400' },
      { messageId: 'wamid.2', status: 'failed', errorCode: 131026, errorTitle: 'Undeliverable' },
    ]);
  });

  it('valida la firma X-Hub-Signature-256 con HMAC-SHA256', () => {
    const rawBody = '{"object":"whatsapp_business_account"}';
    const secret = 'mi-app-secret';
    const { createHmac } = require('crypto');
    const signature = `sha256=${createHmac('sha256', secret).update(rawBody).digest('hex')}`;
    expect(verifyWhatsAppWebhookSignature(rawBody, signature, secret)).toBe(true);
    expect(verifyWhatsAppWebhookSignature(rawBody, 'sha256=invalida', secret)).toBe(false);
    expect(verifyWhatsAppWebhookSignature(rawBody, signature, 'otro-secret')).toBe(false);
  });
});
