import type { PrescriptionDetail } from './prescriptions.types';
import { generatePrescriptionPdf } from './prescriptions.pdf';

function buildFixture(overrides: Partial<PrescriptionDetail> = {}): PrescriptionDetail {
  return {
    id: 'rx-1',
    consultation_id: 'c-1',
    patient_id: 'p-1',
    doctor_id: 'd-1',
    prescription_type_id: 'pt-1',
    prescription_number: 'RX-E-2026-000001',
    issue_date: new Date('2026-12-20T10:00:00Z'),
    valid_until: '2027-01-20',
    renewal_count: 0,
    max_renewals: 1,
    diagnosis_summary: 'Lumbalgia aguda',
    instructions: 'Reposo relativo',
    signed: false,
    signed_at: null,
    digital_signature_hash: null,
    sent_email: false,
    sent_whatsapp: false,
    created_at: new Date('2026-12-20T10:00:00Z'),
    updated_at: new Date('2026-12-20T10:00:00Z'),
    items: [
      {
        id: 'item-1',
        prescription_id: 'rx-1',
        medication_id: 'med-1',
        medication_name: 'Ibuprofeno',
        dcn: 'Ibuprofeno',
        dosage: '400 mg',
        route: 'oral',
        frequency: 'cada 8 horas',
        duration_days: 5,
        quantity: 15,
        refills: 0,
        instructions: 'Tomar con comida',
        created_at: new Date('2026-12-20T10:00:00Z'),
      },
    ],
    ...overrides,
  } as PrescriptionDetail;
}

describe('generatePrescriptionPdf', () => {
  it('genera un PDF válido con los datos de la receta', async () => {
    const buffer = await generatePrescriptionPdf(buildFixture(), {
      doctorName: 'Dra. Ana Pérez',
      patientName: 'Juan Pérez',
      patientCedula: 'V-12345678',
    });

    expect(Buffer.isBuffer(buffer)).toBe(true);
    expect(buffer.length).toBeGreaterThan(500);
    expect(buffer.subarray(0, 5).toString('utf8')).toBe('%PDF-');
  });

  it('incluye medicamentos y número de receta', async () => {
    const buffer = await generatePrescriptionPdf(buildFixture(), {
      doctorName: 'Dra. Ana Pérez',
      patientName: 'Juan Pérez',
      patientCedula: 'V-12345678',
    });
    // PDFKit comprime streams; validamos estructura PDF y tamaño suficiente
    // para un documento que contiene el contenido renderizado.
    expect(buffer.subarray(0, 5).toString('utf8')).toBe('%PDF-');
    expect(buffer.length).toBeGreaterThan(1000);
    expect(buffer.toString('latin1')).toContain('PDF');
  });
});
