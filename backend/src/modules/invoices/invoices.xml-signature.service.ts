/**
 * Servicio de firma digital de XML de factura (Task 4.3)
 * Medical-System — Consultorio Médico Especializado (Venezuela)
 *
 * Principio SRP: carga material criptográfico y firma documentos XML.
 * Principio DIP: el controlador depende de esta abstracción/servicio inyectado.
 */

import fs from 'fs';
import { X509Certificate } from 'crypto';
import { signInvoiceXml, CertificateInfo } from './invoices.xml-signature';

export interface XmlSignatureConfig {
  certPath?: string;
  keyPath?: string;
  /** PEM directo (útil para tests / secretos inyectados). */
  certPem?: string;
  keyPem?: string;
  keyPassphrase?: string;
}

export interface XmlSignatureResult {
  signedXml?: string;
  error?: string;
  certificate?: CertificateInfo;
}

export interface IInvoiceXmlSignatureService {
  sign(xml: string): XmlSignatureResult;
}

export class InvoiceXmlSignatureService implements IInvoiceXmlSignatureService {
  constructor(private readonly config: XmlSignatureConfig) {}

  sign(xml: string): XmlSignatureResult {
    try {
      const { keyPem, certPem } = this.loadMaterial();
      if (!keyPem) {
        return { signedXml: undefined, error: 'No hay clave privada configurada para firmar el XML' };
      }

      let certificateInfo: CertificateInfo | undefined;
      if (certPem) {
        try {
          const cert = new X509Certificate(certPem);
          certificateInfo = { subject: cert.subject, issuer: cert.issuer, serialNumber: cert.serialNumber };
        } catch {
          // La metadata del certificado es opcional; la firma puede continuar.
          certificateInfo = undefined;
        }
      }

      const signedXml = signInvoiceXml(xml, { privateKeyPem: keyPem, certificatePem: certPem, certificateInfo });
      return { signedXml, certificate: certificateInfo };
    } catch (error: any) {
      return { signedXml: undefined, error: error?.message || 'No se pudo firmar el XML de la factura' };
    }
  }

  private loadMaterial(): { keyPem: string; certPem: string } {
    const keyPem = (this.config.keyPem || '').trim() || this.readFileMaybe(this.config.keyPath);
    const certPem = (this.config.certPem || '').trim() || this.readFileMaybe(this.config.certPath);
    return { keyPem, certPem };
  }

  private readFileMaybe(pathValue?: string): string {
    const p = (pathValue || '').trim();
    if (!p) return '';
    if (!fs.existsSync(p)) {
      throw new Error(`No se encontró el archivo configurado: ${p}`);
    }
    return fs.readFileSync(p, 'utf8');
  }
}
