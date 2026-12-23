/**
 * Pruebas del cliente del web service del SENIAT (Task 4.4) — TDD
 */

import {
  SeniatHttpClient,
  MockSeniatClient,
  parseSeniatResponse,
  HttpPostFn,
} from './seniat.client';

const signedXml = `<?xml version="1.0" encoding="UTF-8"?><FacturaElectronica><Signature><SignatureValue>abc</SignatureValue></Signature></FacturaElectronica>`;
const context = { invoiceNumber: 'A-00000001', rifIssuer: 'J-00000000-0' };

describe('parseSeniatResponse', () => {
  it('extrae autorización, código de control y fecha de una respuesta aprobada', () => {
    const xml = `<soap:Envelope xmlns:soap="http://schemas.xmlsoap.org/soap/envelope/">
      <soap:Body><RespuestaAutorizacion>
        <Estatus>AUTORIZADA</Estatus>
        <NumeroAutorizacion>00-987654</NumeroAutorizacion>
        <CodigoControl>AB-12-34</CodigoControl>
        <FechaAutorizacion>2026-12-23T10:00:00-04:00</FechaAutorizacion>
      </RespuestaAutorizacion></soap:Body></soap:Envelope>`;
    const result = parseSeniatResponse(xml);
    expect(result.approved).toBe(true);
    expect(result.authorizationNumber).toBe('00-987654');
    expect(result.controlCode).toBe('AB-12-34');
    expect(result.authorizedAt).toEqual(new Date('2026-12-23T10:00:00-04:00'));
    expect(result.error).toBeUndefined();
  });

  it('detecta rechazo del SENIAT con mensaje de error', () => {
    const xml = `<Respuesta><Estatus>RECHAZADA</Estatus><MensajeError>RIF del emisor inválido</MensajeError></Respuesta>`;
    const result = parseSeniatResponse(xml);
    expect(result.approved).toBe(false);
    expect(result.error).toMatch(/RIF/i);
    expect(result.errorType).toBe('rejected');
  });

  it('rechaza respuesta vacía o sin campos reconocibles', () => {
    expect(parseSeniatResponse('').approved).toBe(false);
    expect(parseSeniatResponse('<html>502 Bad Gateway</html>').error).toMatch(/inválida|invalida/i);
  });
});

describe('SeniatHttpClient', () => {
  it('envía el XML firmado por POST y devuelve la autorización', async () => {
    const transport: jest.Mock<Promise<{ status: number; body: string }>> = jest.fn().mockResolvedValue({
      status: 200,
      body: `<Respuesta><Estatus>AUTORIZADA</Estatus><NumeroAutorizacion>AUT-1</NumeroAutorizacion><CodigoControl>CC-1</CodigoControl></Respuesta>`,
    });
    const client = new SeniatHttpClient({ url: 'https://seniat.test/ws', transport });

    const result = await client.submit(signedXml, context);

    expect(result.approved).toBe(true);
    expect(result.authorizationNumber).toBe('AUT-1');
    expect(transport).toHaveBeenCalledWith(
      'https://seniat.test/ws',
      signedXml,
      expect.objectContaining({ 'Content-Type': 'application/xml; charset=utf-8' }),
      expect.any(Number)
    );
  });

  it('devuelve error controlado si el transporte falla', async () => {
    const transport: HttpPostFn = jest.fn().mockRejectedValue(new Error('ETIMEDOUT'));
    const client = new SeniatHttpClient({ url: 'https://seniat.test/ws', transport });
    const result = await client.submit(signedXml, context);

    expect(result.approved).toBe(false);
    expect(result.error).toMatch(/ETIMEDOUT|conexión/i);
  });

  it('devuelve error si el servicio responde HTTP 500', async () => {
    const transport: HttpPostFn = jest.fn().mockResolvedValue({ status: 500, body: 'Internal Server Error' });
    const client = new SeniatHttpClient({ url: 'https://seniat.test/ws', transport });
    const result = await client.submit(signedXml, context);

    expect(result.approved).toBe(false);
    expect(result.error).toMatch(/500/i);
  });

  it('requiere URL configurada', async () => {
    const client = new SeniatHttpClient({ url: '', transport: jest.fn() });
    const result = await client.submit(signedXml, context);
    expect(result.error).toMatch(/URL/i);
  });
});

describe('MockSeniatClient', () => {
  it('simula autorización para desarrollo sin servicio externo', async () => {
    const client = new MockSeniatClient();
    const result = await client.submit(signedXml, context);
    expect(result.approved).toBe(true);
    expect(result.authorizationNumber).toMatch(/AUT-/);
    expect(result.controlCode).toMatch(/^[A-Z0-9-]+$/);
    expect(result.rawResponse).toContain('AUTORIZADA');
  });
});
