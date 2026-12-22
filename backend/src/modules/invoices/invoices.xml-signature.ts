/**
 * Firma digital de XML de factura electrónica (Task 4.3)
 * Medical-System — Consultorio Médico Especializado (Venezuela)
 *
 * Principio SRP: firma/verifica el documento XML usando criptografía.
 * No accede a BD ni HTTP. Usa RSA-SHA256 sobre el contenido XML canónico
 * (documento sin bloque de firma, normalizado por trim).
 */

import { createHash, createSign, createVerify, createPrivateKey, createPublicKey, X509Certificate } from 'crypto';

export interface CertificateInfo {
  subject?: string;
  issuer?: string;
  serialNumber?: string;
}

export interface SignXmlInput {
  privateKeyPem: string;
  certificatePem?: string;
  certificateInfo?: CertificateInfo;
}

export interface VerifyXmlInput {
  publicKeyPem?: string;
  certificatePem?: string;
}

export interface VerifyXmlResult {
  valid: boolean;
  error?: string;
}

const SIGNATURE_TAG = 'Signature';
const ROOT_CLOSE = '</FacturaElectronica>';

function escapeXml(value: string): string {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function canonicalize(xml: string): string {
  return xml.trim();
}

function digestOf(xml: string): Buffer {
  return createHash('sha256').update(canonicalize(xml), 'utf8').digest();
}

function removeSignatureBlock(xml: string): string {
  return xml.replace(/\n?\s*<Signature[\s\S]*?<\/Signature>/, '').trim();
}

function extractTag(xml: string, tag: string): string | null {
  const m = xml.match(new RegExp(`<${tag}>([\\s\\S]*?)<\\/${tag}>`));
  return m ? m[1] : null;
}

function resolveCertificateInfo(input: SignXmlInput): CertificateInfo | undefined {
  if (input.certificateInfo) return input.certificateInfo;
  if (!input.certificatePem) return undefined;
  try {
    const cert = new X509Certificate(input.certificatePem);
    return { subject: cert.subject, issuer: cert.issuer, serialNumber: cert.serialNumber };
  } catch {
    return undefined;
  }
}

function buildSignatureBlock(input: SignXmlInput, canonicalXml: string): string {
  const digest = digestOf(canonicalXml).toString('base64');

  let signatureValue: string;
  try {
    const key = createPrivateKey(input.privateKeyPem);
    const signer = createSign('RSA-SHA256');
    signer.update(canonicalXml, 'utf8');
    signer.end();
    signatureValue = signer.sign(key).toString('base64');
  } catch (error: any) {
    throw new Error(`No se pudo firmar el XML: clave privada inválida (${error?.message || 'error'})`);
  }

  const certInfo = resolveCertificateInfo(input);
  const lines: string[] = [];
  lines.push(`  <${SIGNATURE_TAG} xmlns="http://www.w3.org/2000/09/xmldsig#">`);
  lines.push('    <SignedInfo>');
  lines.push('      <CanonicalizationMethod Algorithm="xml-trim" />');
  lines.push('      <SignatureMethod><Algorithm>RSA-SHA256</Algorithm></SignatureMethod>');
  lines.push('      <Reference URI="">');
  lines.push('        <DigestMethod><Algorithm>SHA-256</Algorithm></DigestMethod>');
  lines.push(`        <DigestValue>${digest}</DigestValue>`);
  lines.push('      </Reference>');
  lines.push('    </SignedInfo>');
  lines.push(`    <SignatureValue>${signatureValue}</SignatureValue>`);

  if (certInfo && (certInfo.subject || certInfo.issuer || certInfo.serialNumber)) {
    lines.push('    <KeyInfo>');
    lines.push('      <X509Data>');
    if (certInfo.subject) lines.push(`        <Subject>${escapeXml(certInfo.subject)}</Subject>`);
    if (certInfo.issuer) lines.push(`        <Issuer>${escapeXml(certInfo.issuer)}</Issuer>`);
    if (certInfo.serialNumber) lines.push(`        <SerialNumber>${escapeXml(certInfo.serialNumber)}</SerialNumber>`);
    lines.push('      </X509Data>');
    lines.push('    </KeyInfo>');
  }

  lines.push(`  </${SIGNATURE_TAG}>`);
  return lines.join('\n');
}

/**
 * Firma un XML de factura y devuelve el documento firmado.
 * La firma cubre el XML completo sin el bloque <Signature>.
 */
export function signInvoiceXml(xml: string, input: SignXmlInput): string {
  if (!xml || !xml.trim()) {
    throw new Error('El XML a firmar es requerido');
  }
  if (!input?.privateKeyPem || !input.privateKeyPem.trim()) {
    throw new Error('La clave privada del certificado es requerida');
  }

  const canonicalXml = canonicalize(xml);
  const signatureBlock = buildSignatureBlock(input, canonicalXml);

  const closeIndex = canonicalXml.lastIndexOf(ROOT_CLOSE);
  if (closeIndex === -1) {
    // Fallback: append signature at end
    return `${canonicalXml}\n${signatureBlock}\n`;
  }

  const before = canonicalXml.slice(0, closeIndex).trimEnd();
  return `${before}\n${signatureBlock}\n${ROOT_CLOSE}\n`;
}

/**
 * Verifica la firma de un XML firmado. Devuelve { valid: false } si no se
 * puede verificar (sin lanzar), para uso seguro en flujos de negocio.
 */
export function verifyInvoiceXmlSignature(xml: string, input: VerifyXmlInput): VerifyXmlResult {
  try {
    if (!xml || !xml.includes(`<${SIGNATURE_TAG}`)) {
      return { valid: false, error: 'El XML no contiene una firma' };
    }

    const signatureValueB64 = extractTag(xml, 'SignatureValue');
    const digestValueB64 = extractTag(xml, 'DigestValue');
    if (!signatureValueB64 || !digestValueB64) {
      return { valid: false, error: 'La firma está incompleta' };
    }

    const canonicalXml = removeSignatureBlock(xml);
    const expectedDigest = digestOf(canonicalXml).toString('base64');
    if (expectedDigest !== digestValueB64.trim()) {
      return { valid: false, error: 'Digest inválido' };
    }

    let publicKey;
    if (input.publicKeyPem) {
      publicKey = createPublicKey(input.publicKeyPem);
    } else if (input.certificatePem) {
      publicKey = new X509Certificate(input.certificatePem).publicKey;
    } else {
      return { valid: false, error: 'Se requiere clave pública o certificado para verificar' };
    }

    const verifier = createVerify('RSA-SHA256');
    verifier.update(canonicalXml, 'utf8');
    verifier.end();
    const valid = verifier.verify(publicKey, Buffer.from(signatureValueB64.trim(), 'base64'));
    return { valid, error: valid ? undefined : 'Firma inválida' };
  } catch (error: any) {
    return { valid: false, error: error?.message || 'No se pudo verificar la firma' };
  }
}
