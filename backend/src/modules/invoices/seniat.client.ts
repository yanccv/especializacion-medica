/**
 * Cliente del web service del SENIAT (Task 4.4)
 * Medical-System — Consultorio Médico Especializado (Venezuela)
 *
 * Principio SRP: transmite el XML firmado e interpreta la respuesta.
 * Principio DIP: expone ISeniatClient y permite inyectar el transporte HTTP.
 * Nota: el esquema oficial depende de la resolución SENIAT vigente; se soportan
 * etiquetas con o sin prefijo de namespace y estados en español/inglés.
 */

import http from 'http';
import https from 'https';

export interface SeniatSubmissionContext {
  invoiceNumber: string;
  rifIssuer: string;
}

export interface SeniatSubmissionResult {
  approved: boolean;
  authorizationNumber?: string;
  controlCode?: string;
  authorizedAt?: Date;
  message?: string;
  rawResponse?: string;
  error?: string;
  /** rejected: el SENIAT devolvió un rechazo; error: fallo de comunicación o respuesta inválida */
  errorType?: 'rejected' | 'error';
  statusCode?: number;
}

export interface ISeniatClient {
  submit(signedXml: string, context: SeniatSubmissionContext): Promise<SeniatSubmissionResult>;
}

export interface HttpTransportResponse {
  status: number;
  body: string;
}

export type HttpPostFn = (
  url: string,
  body: string,
  headers: Record<string, string>,
  timeoutMs: number
) => Promise<HttpTransportResponse>;

function decodeXmlEntities(value: string): string {
  return value
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, '&');
}

function tagValue(xml: string, tag: string): string | undefined {
  const re = new RegExp(
    `<(?:[A-Za-z0-9_]+:)?${tag}(?:\\s[^>]*)?>([\\s\\S]*?)<\\/(?:[A-Za-z0-9_]+:)?${tag}>`,
    'i'
  );
  const match = re.exec(xml);
  return match ? decodeXmlEntities(match[1].trim()) : undefined;
}

/** Interpreta la respuesta XML del web service del SENIAT. */
export function parseSeniatResponse(xml: string): SeniatSubmissionResult {
  const raw = (xml || '').trim();
  if (!raw) {
    return { approved: false, error: 'Respuesta vacía del SENIAT' };
  }

  const status = tagValue(raw, 'Estatus') || tagValue(raw, 'Status') || tagValue(raw, 'Respuesta');
  const authorizationNumber = tagValue(raw, 'NumeroAutorizacion') || tagValue(raw, 'AuthorizationNumber');
  const controlCode = tagValue(raw, 'CodigoControl') || tagValue(raw, 'ControlCode');
  const errorMsg = tagValue(raw, 'MensajeError') || tagValue(raw, 'Error') || tagValue(raw, 'Mensaje');
  const dateStr = tagValue(raw, 'FechaAutorizacion') || tagValue(raw, 'AuthorizedAt');
  const authorizedAt = dateStr ? new Date(dateStr) : new Date();

  const rejected = /^(RECHAZAD|ERROR|FALLID|ANULAD|INVALID)/i.test(status || '')
    || Boolean(errorMsg && !/^(OK|AUTORIZAD)/i.test(status || ''));
  if (rejected) {
    return {
      approved: false,
      error: errorMsg || `SENIAT rechazó la solicitud (${status || 'sin estatus'})`,
      errorType: 'rejected',
      rawResponse: raw,
    };
  }

  const approvedByStatus = /^(AUTORIZAD|APROBAD|EXITOS|OK|ACEPTAD)/i.test(status || '');
  if (approvedByStatus || (authorizationNumber && controlCode)) {
    return {
      approved: true,
      authorizationNumber: authorizationNumber || `AUT-${Date.now()}`,
      controlCode: controlCode || `CTRL-${Date.now()}`,
      authorizedAt: authorizedAt && !Number.isNaN(authorizedAt.getTime()) ? authorizedAt : new Date(),
      message: tagValue(raw, 'Mensaje'),
      rawResponse: raw,
    };
  }

  return { approved: false, error: 'Respuesta inválida del SENIAT', errorType: 'error', rawResponse: raw };
}

/** Transporte HTTP/HTTPS nativo, sin dependencias externas. */
export const defaultHttpPost: HttpPostFn = (url, body, headers, timeoutMs) =>
  new Promise((resolve, reject) => {
    let parsed: URL;
    try {
      parsed = new URL(url);
    } catch {
      reject(new Error('URL del SENIAT inválida'));
      return;
    }
    const transport = parsed.protocol === 'https:' ? https : http;
    const req = transport.request(
      parsed,
      { method: 'POST', headers: { ...headers, 'Content-Length': Buffer.byteLength(body) }, timeout: timeoutMs },
      (res) => {
        const chunks: Buffer[] = [];
        let size = 0;
        res.on('data', (chunk: Buffer) => {
          size += chunk.length;
          if (size > 2 * 1024 * 1024) {
            req.destroy(new Error('Respuesta del SENIAT demasiado grande'));
            return;
          }
          chunks.push(chunk);
        });
        res.on('end', () => resolve({ status: res.statusCode || 0, body: Buffer.concat(chunks).toString('utf8') }));
      }
    );
    req.on('timeout', () => req.destroy(new Error('Tiempo de espera agotado al contactar al SENIAT')));
    req.on('error', reject);
    req.write(body);
    req.end();
  });

export interface SeniatHttpClientOptions {
  url: string;
  timeoutMs?: number;
  transport?: HttpPostFn;
}

export class SeniatHttpClient implements ISeniatClient {
  private readonly url: string;
  private readonly timeoutMs: number;
  private readonly transport: HttpPostFn;

  constructor(options: SeniatHttpClientOptions) {
    this.url = options.url;
    this.timeoutMs = options.timeoutMs ?? 15000;
    this.transport = options.transport ?? defaultHttpPost;
  }

  async submit(signedXml: string, _context: SeniatSubmissionContext): Promise<SeniatSubmissionResult> {
    if (!this.url) {
      return { approved: false, error: 'URL del web service del SENIAT no configurada' };
    }
    if (!signedXml || !signedXml.trim()) {
      return { approved: false, error: 'El XML firmado es requerido' };
    }

    try {
      const response = await this.transport(
        this.url,
        signedXml,
        { 'Content-Type': 'application/xml; charset=utf-8', Accept: 'application/xml, text/xml' },
        this.timeoutMs
      );
      if (response.status < 200 || response.status >= 300) {
        return {
          approved: false,
          error: `El SENIAT respondió con HTTP ${response.status}`,
          errorType: 'error',
          statusCode: response.status,
          rawResponse: response.body,
        };
      }
      return { ...parseSeniatResponse(response.body), statusCode: response.status };
    } catch (error: any) {
      return {
        approved: false,
        error: `Error de comunicación con el SENIAT: ${error?.message || 'desconocido'}`,
        errorType: 'error',
      };
    }
  }
}

/**
 * Cliente simulado para desarrollo/pruebas cuando no se dispone de un
 * web service externo. Sigue el mismo contrato que SeniatHttpClient.
 */
export class MockSeniatClient implements ISeniatClient {
  async submit(_signedXml: string, context: SeniatSubmissionContext): Promise<SeniatSubmissionResult> {
    const safe = (context.invoiceNumber || '00000000').replace(/[^A-Za-z0-9]/g, '');
    const authorizationNumber = `AUT-${safe}`;
    const controlCode = `CTRL-${safe.slice(-6).padStart(6, '0')}`;
    const authorizedAt = new Date();
    const rawResponse = `<RespuestaSENIAT><Estatus>AUTORIZADA</Estatus><NumeroAutorizacion>${authorizationNumber}</NumeroAutorizacion><CodigoControl>${controlCode}</CodigoControl><FechaAutorizacion>${authorizedAt.toISOString()}</FechaAutorizacion></RespuestaSENIAT>`;
    return { approved: true, authorizationNumber, controlCode, authorizedAt, rawResponse };
  }
}
