/**
 * Pruebas de firma digital de XML de factura (Task 4.3) — TDD
 */

import { generateKeyPairSync, createHash, createSign } from 'crypto';
import { signInvoiceXml, verifyInvoiceXmlSignature } from './invoices.xml-signature';
import { InvoiceXmlSignatureService } from './invoices.xml-signature.service';

function makeCertPair() {
  return generateKeyPairSync('rsa', {
    modulusLength: 2048,
    publicKeyEncoding: { type: 'spki', format: 'pem' },
    privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
  });
}

const baseXml = `<?xml version="1.0" encoding="UTF-8"?>
<FacturaElectronica>
  <Factura>
    <Serie>A</Serie>
    <Numero>00000001</Numero>
  </Factura>
  <Totales>
    <Total>116.00</Total>
  </Totales>
</FacturaElectronica>
`;

describe('signInvoiceXml', () => {
  it('firma el XML e inserta un bloque Signature antes del cierre raíz', () => {
    const { privateKey, publicKey } = makeCertPair();
    const signed = signInvoiceXml(baseXml, { privateKeyPem: privateKey });

    expect(signed).toContain('<Signature');
    expect(signed).toContain('<SignatureValue>');
    expect(signed).toContain('<DigestValue>');
    expect(signed).toContain('<Algorithm>RSA-SHA256</Algorithm>');
    expect(signed).toContain('</Signature>\n</FacturaElectronica>');
    expect(signed.startsWith('<?xml version="1.0" encoding="UTF-8"?>')).toBe(true);

    const ok = verifyInvoiceXmlSignature(signed, { publicKeyPem: publicKey });
    expect(ok.valid).toBe(true);
  });

  it('produce una firma verificable y detecta manipulación', () => {
    const { privateKey, publicKey } = makeCertPair();
    const signed = signInvoiceXml(baseXml, { privateKeyPem: privateKey });
    const tampered = signed.replace('<Total>116.00</Total>', '<Total>999.00</Total>');

    const ok = verifyInvoiceXmlSignature(tampered, { publicKeyPem: publicKey });
    expect(ok.valid).toBe(false);
  });

  it('incluye metadata del certificado cuando se proporciona', () => {
    const { privateKey } = makeCertPair();
    // self-signed cert pem for metadata extraction is optional; service passes certPem
    const signed = signInvoiceXml(baseXml, {
      privateKeyPem: privateKey,
      certificateInfo: { subject: 'CN=Consultorio', issuer: 'CN=AC Test', serialNumber: '01' },
    });
    expect(signed).toContain('<Subject>CN=Consultorio</Subject>');
    expect(signed).toContain('<Issuer>CN=AC Test</Issuer>');
    expect(signed).toContain('<SerialNumber>01</SerialNumber>');
  });

  it('rechaza XML vacío o clave inválida', () => {
    const { privateKey } = makeCertPair();
    expect(() => signInvoiceXml('', { privateKeyPem: privateKey })).toThrow(/XML/i);
    expect(() => signInvoiceXml(baseXml, { privateKeyPem: 'nope' })).toThrow(/clave/i);
  });
});

describe('InvoiceXmlSignatureService', () => {
  it('firma usando claves PEM en memoria (config inyectada)', () => {
    const { privateKey, publicKey } = makeCertPair();
    const service = new InvoiceXmlSignatureService({
      certPath: '',
      keyPath: '',
      keyPem: privateKey,
      certPem: '',
    });

    const result = service.sign(baseXml);
    expect(result.error).toBeUndefined();
    expect(result.signedXml).toContain('<Signature');

    const verification = verifyInvoiceXmlSignature(result.signedXml!, { publicKeyPem: publicKey });
    expect(verification.valid).toBe(true);
  });

  it('reporta error controlado cuando no hay certificado configurado', () => {
    const service = new InvoiceXmlSignatureService({ certPath: '', keyPath: '', keyPem: '', certPem: '' });
    const result = service.sign(baseXml);
    expect(result.signedXml).toBeUndefined();
    expect(result.error).toMatch(/certificado|clave/i);
  });
});

describe('digest/sign primitives', () => {
  it('usa SHA-256 sobre el contenido canónico', () => {
    const { privateKey } = makeCertPair();
    const signed = signInvoiceXml(baseXml, { privateKeyPem: privateKey });
    const digest = signed.match(/<DigestValue>([^<]+)<\/DigestValue>/)?.[1];
    const expected = createHash('sha256').update(baseXml.trim(), 'utf8').digest('base64');
    expect(digest).toBe(expected);
  });
});
