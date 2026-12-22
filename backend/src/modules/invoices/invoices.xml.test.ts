/**
 * Pruebas de construcción de XML de factura electrónica (Task 4.2) — TDD
 * Medical-System — Consultorio Médico Especializado (Venezuela)
 */

import type { Invoice } from './invoices.types';
import { buildInvoiceXml, InvoiceXmlIssuerInfo } from './invoices.xml';
import { InvoiceXmlService } from './invoices.xml.service';

function buildInvoiceFixture(overrides: Partial<Invoice> = {}): Invoice {
  return {
    id: 'invoice-1',
    invoice_number: 'A-00000001',
    patient_id: 'patient-1',
    user_id: 'user-1',
    rif_issuer: 'J-00000000-0',
    rif_customer: 'V-12345678',
    customer_name: 'Juan Pérez',
    customer_address: 'Av. Principal, Caracas',
    issue_date: new Date('2026-12-22T15:30:00Z'),
    subtotal: 100,
    tax_rate: 16,
    tax_amount: 16,
    retention_amount: 0,
    total: 116,
    currency: 'VES',
    status: 'draft',
    items: [
      {
        id: 'item-1',
        invoice_id: 'invoice-1',
        description: 'Consulta médica especializada',
        quantity: 1,
        unit_price: 100,
        line_total: 100,
        tax_rate: 16,
        tax_amount: 16,
        created_at: new Date('2026-12-22T15:30:00Z'),
      },
    ],
    tax_lines: [],
    created_at: new Date('2026-12-22T15:30:00Z'),
    updated_at: new Date('2026-12-22T15:30:00Z'),
    ...overrides,
  };
}

const issuer: InvoiceXmlIssuerInfo = {
  name: 'Consultorio Médico Especializado',
  rif: 'J-00000000-0',
  address: 'Caracas, Venezuela',
  phone: '+58 212 000 0000',
  establishment_code: '001',
  point_of_sale: '002',
};

describe('buildInvoiceXml', () => {
  it('genera XML declarado con la estructura referencial del SENIAT', () => {
    const xml = buildInvoiceXml(buildInvoiceFixture(), issuer);

    expect(xml.startsWith('<?xml version="1.0" encoding="UTF-8"?>')).toBe(true);
    expect(xml).toContain('<FacturaElectronica>');
    expect(xml).toContain('<RIF>J-00000000-0</RIF>');
    expect(xml).toContain('<RazonSocial>Consultorio Médico Especializado</RazonSocial>');
    expect(xml).toContain('<Establecimiento>001</Establecimiento>');
    expect(xml).toContain('<PuntoVenta>002</PuntoVenta>');
    expect(xml).toContain('<RIFoCedula>V-12345678</RIFoCedula>');
    expect(xml).toContain('<Nombre>Juan Pérez</Nombre>');
    expect(xml).toContain('<Serie>A</Serie>');
    expect(xml).toContain('<Numero>00000001</Numero>');
    expect(xml).toContain('<Moneda>VES</Moneda>');
    expect(xml).toContain('<TasaIVA>16.00</TasaIVA>');
    expect(xml).toContain('<Descripcion>Consulta médica especializada</Descripcion>');
    expect(xml).toContain('<Subtotal>100.00</Subtotal>');
    expect(xml).toContain('<Total>116.00</Total>');
    expect(xml.trim().endsWith('</FacturaElectronica>')).toBe(true);
  });

  it('escapea caracteres especiales y elimina caracteres de control XML', () => {
    const xml = buildInvoiceXml(
      buildInvoiceFixture({
        customer_name: 'Ana & <"Juan"> Pérez',
        items: [
          {
            id: 'item-1',
            invoice_id: 'invoice-1',
            description: 'Consulta \u0001 con signo & y <comillas>',
            quantity: 1,
            unit_price: 50,
            line_total: 50,
            tax_rate: 16,
            tax_amount: 8,
            created_at: new Date('2026-12-22T15:30:00Z'),
          },
        ],
      }),
      issuer
    );

    expect(xml).toContain('Ana &amp; &lt;&quot;Juan&quot;&gt; Pérez');
    expect(xml).toContain('Consulta  con signo &amp; y &lt;comillas&gt;');
    expect(xml).not.toContain('\u0001');
  });

  it('formatea fecha en zona horaria de Venezuela y-T04:00', () => {
    const xml = buildInvoiceXml(buildInvoiceFixture(), issuer);
    // 2026-12-22T15:30:00Z -> 2026-12-22 11:30:00 VET (-04:00)
    expect(xml).toContain('<Fecha>2026-12-22T11:30:00-04:00</Fecha>');
  });

  it('incluye tipo de cambio, retención ISLR y autorización SENIAT cuando existen', () => {
    const xml = buildInvoiceXml(
      buildInvoiceFixture({
        exchange_rate: 35.5,
        retention_amount: 3.5,
        total: 112.5,
        seniat_authorization_number: '00-123456',
        seniat_control_code: 'AB-12-34',
        seniat_authorized_at: new Date('2026-12-22T16:00:00Z'),
      }),
      issuer
    );

    expect(xml).toContain('<TipoCambio>35.5000</TipoCambio>');
    expect(xml).toContain('<RetencionISLR>3.50</RetencionISLR>');
    expect(xml).toContain('<NumeroAutorizacion>00-123456</NumeroAutorizacion>');
    expect(xml).toContain('<CodigoControl>AB-12-34</CodigoControl>');
    expect(xml).toContain('<FechaAutorizacion>2026-12-22T12:00:00-04:00</FechaAutorizacion>');
  });

  it('omite bloques opcionales cuando no hay datos', () => {
    const xml = buildInvoiceXml(buildInvoiceFixture({ rif_customer: undefined, customer_address: undefined }));

    expect(xml).not.toContain('<AutorizacionSENIAT>');
    expect(xml).not.toContain('<RetencionISLR>');
    expect(xml).not.toContain('<TipoCambio>');
    expect(xml).not.toContain('<Establecimiento>');
    expect(xml).not.toContain('<RIFoCedula>');
    expect(xml).not.toContain('<Direccion>');
  });

  it('rechaza facturas sin número, RIF de emisor, cliente o ítems', () => {
    expect(() => buildInvoiceXml(buildInvoiceFixture({ invoice_number: '' }), issuer))
      .toThrow(/número de factura/i);
    expect(() => buildInvoiceXml(buildInvoiceFixture({ rif_issuer: '' })))
      .toThrow(/RIF/i);
    expect(() => buildInvoiceXml(buildInvoiceFixture({ customer_name: '' }), issuer))
      .toThrow(/cliente/i);
    expect(() => buildInvoiceXml(buildInvoiceFixture({ items: [] }), issuer))
      .toThrow(/ítem/i);
  });
});

describe('InvoiceXmlService', () => {
  const service = new InvoiceXmlService();

  it('devuelve el XML de la factura', () => {
    const result = service.generate(buildInvoiceFixture(), issuer);
    expect(result.error).toBeUndefined();
    expect(result.xml).toContain('<FacturaElectronica>');
  });

  it('devuelve error controlado ante datos inválidos', () => {
    const result = service.generate(buildInvoiceFixture({ total: Number.NaN }), issuer);
    expect(result.xml).toBeUndefined();
    expect(result.error).toMatch(/total/i);
  });
});
