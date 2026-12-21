/**
 * Generación de PDF de recetas
 * Medical-System — Consultorio Médico Especializado (Venezuela)
 *
 * Principio SRP: renderiza un PDF a partir de una receta ya cargada.
 * No accede a la base de datos ni conoce HTTP.
 */

import PDFDocument from 'pdfkit';
import type { PrescriptionDetail } from './prescriptions.types';

export interface PrescriptionPdfInfo {
  doctorName: string;
  patientName: string;
  patientCedula: string;
  clinicName?: string;
  clinicRif?: string;
  clinicAddress?: string;
}

const MARGIN = 50;

function formatDate(value: Date | string | null): string {
  if (!value) return '-';
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  return date.toLocaleDateString('es-VE', { timeZone: 'America/Caracas' });
}

export async function generatePrescriptionPdf(
  prescription: PrescriptionDetail,
  info: PrescriptionPdfInfo
): Promise<Buffer> {
  const doc = new PDFDocument({ size: 'LETTER', margin: MARGIN });
  const chunks: Buffer[] = [];

  return new Promise<Buffer>((resolve, reject) => {
    doc.on('data', (chunk: Buffer) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    // Encabezado
    doc.fontSize(16).font('Helvetica-Bold').text(info.clinicName || 'Medical-System', { align: 'center' });
    doc.moveDown(0.2);
    doc.fontSize(9).font('Helvetica').fillColor('#444444');
    const meta = [info.clinicRif ? `RIF: ${info.clinicRif}` : null, info.clinicAddress || null]
      .filter(Boolean)
      .join(' · ');
    if (meta) doc.text(meta, { align: 'center' });
    doc.moveDown(0.8);

    doc.fillColor('#000000').fontSize(14).font('Helvetica-Bold').text('RÉCIPE / INDICACIONES MÉDICAS', { align: 'center' });
    doc.moveDown(0.5);

    // Datos de receta
    doc.fontSize(10).font('Helvetica');
    doc.text(`Nº Receta: ${prescription.prescription_number || 'Sin número'}`);
    doc.text(`Fecha de emisión: ${formatDate(prescription.issue_date)}`);
    doc.text(`Válida hasta: ${formatDate(prescription.valid_until)}`);
    doc.text(`Renovaciones: ${prescription.renewal_count}/${prescription.max_renewals}`);
    doc.moveDown(0.5);

    // Paciente / médico
    doc.font('Helvetica-Bold').text('Paciente: ', { continued: true }).font('Helvetica').text(`${info.patientName} (${info.patientCedula})`);
    doc.font('Helvetica-Bold').text('Médico: ', { continued: true }).font('Helvetica').text(info.doctorName);
    if (prescription.diagnosis_summary) {
      doc.font('Helvetica-Bold').text('Diagnóstico: ', { continued: true }).font('Helvetica').text(prescription.diagnosis_summary);
    }
    doc.moveDown(0.8);

    // Medicamentos
    doc.font('Helvetica-Bold').fontSize(11).text('Medicamentos indicados');
    doc.moveDown(0.3);
    doc.font('Helvetica').fontSize(10);

    if (prescription.items.length === 0) {
      doc.text('Sin medicamentos indicados.');
    } else {
      prescription.items.forEach((item, index) => {
        doc.font('Helvetica-Bold').text(`${index + 1}. ${item.medication_name}${item.dcn ? ` (${item.dcn})` : ''}`);
        doc.font('Helvetica');
        const details = [
          `Dosis: ${item.dosage}`,
          `Vía: ${item.route}`,
          `Frecuencia: ${item.frequency}`,
          item.duration_days != null ? `Duración: ${item.duration_days} día(s)` : null,
          item.quantity != null ? `Cantidad: ${item.quantity}` : null,
        ].filter(Boolean).join(' · ');
        doc.text(`   ${details}`);
        if (item.instructions) doc.text(`   Indicaciones: ${item.instructions}`);
        doc.moveDown(0.3);
      });
    }

    if (prescription.instructions) {
      doc.moveDown(0.5);
      doc.font('Helvetica-Bold').text('Indicaciones generales:');
      doc.font('Helvetica').text(prescription.instructions);
    }

    // Pie
    doc.moveDown(2);
    doc.fontSize(9).fillColor('#444444');
    doc.text('Documento generado por Medical-System. Verifique autenticidad mediante el enlace seguro proporcionado por el consultorio.', {
      align: 'center',
    });
    doc.text(`ID: ${prescription.id}`, { align: 'center' });

    doc.end();
  });
}
