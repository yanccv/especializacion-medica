import { WhatsAppConfigInput } from '@/services/whatsapp.service';

export interface WhatsAppFormValues extends WhatsAppConfigInput {}

export interface WhatsAppTestFormValues {
  to: string;
  body: string;
}

export function emptyWhatsAppForm(): WhatsAppFormValues {
  return {
    mode: 'mock',
    apiUrl: 'https://graph.facebook.com/v18.0',
    phoneNumberId: '',
    accessToken: '',
    verifyToken: '',
    defaultLanguage: 'es_VE',
    isEnabled: true,
  };
}

/** Valida la configuración del canal antes de enviarla al backend. */
export function validateWhatsAppForm(values: WhatsAppFormValues): Record<string, string> {
  const errors: Record<string, string> = {};
  const apiUrl = values.apiUrl.trim();

  if (!/^https?:\/\/[^\s/]+(?:\/[^\s]*)?$/.test(apiUrl)) {
    errors.apiUrl = 'Ingrese una URL válida de la API de Meta';
  } else if (values.mode === 'live' && !apiUrl.startsWith('https://')) {
    errors.apiUrl = 'La API de Meta requiere HTTPS en modo live';
  }

  if (!/^[a-z]{2}(_[A-Z]{2})?$/.test(values.defaultLanguage.trim())) {
    errors.defaultLanguage = 'Use un código de idioma válido (ej. es_VE o en)';
  }

  if (values.verifyToken.trim() && values.verifyToken.trim().length < 6) {
    errors.verifyToken = 'El verify token debe tener al menos 6 caracteres';
  }

  if (values.mode === 'live') {
    if (!/^[A-Za-z0-9_-]{5,100}$/.test(values.phoneNumberId.trim())) {
      errors.phoneNumberId = 'El Phone Number ID de Meta es obligatorio en modo live';
    }
    if (values.accessToken.trim().length < 10) {
      errors.accessToken = 'Ingrese un Access Token válido de Meta (o mantenga el ya guardado)';
    }
    if (!values.verifyToken.trim()) {
      errors.verifyToken = 'El Verify Token es obligatorio para el webhook en modo live';
    }
  }

  return errors;
}

/** Normaliza teléfonos venezolanos a E.164 antes de probar el envío. */
export function normalizeWhatsAppPhone(raw: string): string | null {
  const digits = raw.replace(/[\s\-()+.]/g, '');
  if (/^04\d{9}$/.test(digits)) return `58${digits.slice(1)}`;
  if (/^58\d{10}$/.test(digits)) return digits;
  if (/^4\d{9}$/.test(digits)) return `58${digits}`;
  if (/^[1-9]\d{7,14}$/.test(digits)) return digits;
  return null;
}

export function validateWhatsAppTestForm(
  values: WhatsAppTestFormValues
): Record<string, string> {
  const errors: Record<string, string> = {};
  if (!normalizeWhatsAppPhone(values.to)) {
    errors.to = 'Use un número válido, por ejemplo +584121234567 o 04121234567';
  }
  if (!values.body.trim()) {
    errors.body = 'Escriba el mensaje de prueba';
  }
  return errors;
}
