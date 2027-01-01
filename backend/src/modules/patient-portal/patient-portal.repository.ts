/**
 * Repositorio del portal del paciente — solo consultas acotadas a un patient_id
 * y registro de consentimientos.
 * Medical-System — Consultorio Médico Especializado (Venezuela)
 *
 * Principio SRP: acceso a datos; nunca expone notas internas, flags de
 * recordatorio ni datos de otros pacientes.
 */

import { Pool } from 'pg';
import { IPatientPortalRepository } from './patient-portal.repository.interface';
import {
  NormalizedPortalLoginInput,
  PortalAppointment,
  PortalConsentUpdate,
  PortalInvoice,
  PortalListOptions,
  PortalPatientIdentity,
  PortalPayment,
  PortalPrescription,
  PortalPrescriptionItem,
  PortalProfile,
} from './patient-portal.types';

const ACTIVE_APPOINTMENT_STATUSES = "('scheduled', 'confirmed')";

function toNumber(value: any): number {
  return value === null || value === undefined ? 0 : parseFloat(value);
}

export class PatientPortalRepository implements IPatientPortalRepository {
  constructor(private readonly pool: Pool) {}

  async findPatientByCredentials(
    input: NormalizedPortalLoginInput
  ): Promise<PortalPatientIdentity | null> {
    const result = await this.pool.query(
      `SELECT id, cedula_type, cedula_number, cedula, first_name, last_name,
              full_name, birth_date
       FROM patients
       WHERE cedula_type = $1
         AND cedula_number = $2
         AND birth_date = $3::date
         AND deleted_at IS NULL
       LIMIT 1`,
      [input.cedula_type, input.cedula_number, input.birth_date]
    );
    return result.rows[0] ?? null;
  }

  async getProfile(patientId: string): Promise<PortalProfile | null> {
    const result = await this.pool.query(
      `SELECT id, full_name, cedula, email, whatsapp,
              consent_data_processing, consent_marketing, consent_whatsapp
       FROM patients
       WHERE id = $1 AND deleted_at IS NULL`,
      [patientId]
    );
    return result.rows[0] ?? null;
  }

  async listAppointments(
    patientId: string,
    options: PortalListOptions
  ): Promise<PortalAppointment[]> {
    const limit = Math.min(Math.max(options.limit ?? 20, 1), 100);
    const offset = Math.max(options.offset ?? 0, 0);
    const whereScope =
      options.scope === 'upcoming'
        ? `AND a.appointment_date >= NOW() AND a.status IN ${ACTIVE_APPOINTMENT_STATUSES}`
        : options.scope === 'history'
          ? `AND (a.appointment_date < NOW() OR a.status NOT IN ${ACTIVE_APPOINTMENT_STATUSES})`
          : '';
    const order = options.scope === 'upcoming' ? 'ASC' : 'DESC';

    const result = await this.pool.query(
      `SELECT a.id, a.appointment_date, a.duration_min, a.type, a.status, a.reason,
              u.full_name AS doctor_name, s.name AS specialty_name
       FROM appointments a
       LEFT JOIN users u ON u.id = a.doctor_id
       LEFT JOIN specialties s ON s.id = a.specialty_id
       WHERE a.patient_id = $1
         ${whereScope}
       ORDER BY a.appointment_date ${order}
       LIMIT $2 OFFSET $3`,
      [patientId, limit, offset]
    );
    return result.rows;
  }

  private async loadPrescriptionItems(
    prescriptionIds: string[]
  ): Promise<Map<string, PortalPrescriptionItem[]>> {
    const byPrescription = new Map<string, PortalPrescriptionItem[]>();
    if (prescriptionIds.length === 0) return byPrescription;

    const result = await this.pool.query(
      `SELECT id, prescription_id, medication_name, dosage, route, frequency,
              duration_days, quantity, instructions
       FROM prescription_items
       WHERE prescription_id = ANY($1::uuid[])
       ORDER BY created_at ASC, id ASC`,
      [prescriptionIds]
    );

    for (const row of result.rows) {
      const list = byPrescription.get(row.prescription_id) || [];
      list.push(row);
      byPrescription.set(row.prescription_id, list);
    }
    return byPrescription;
  }

  async listPrescriptions(
    patientId: string,
    options: PortalListOptions
  ): Promise<PortalPrescription[]> {
    const limit = Math.min(Math.max(options.limit ?? 20, 1), 100);
    const offset = Math.max(options.offset ?? 0, 0);

    const result = await this.pool.query(
      `SELECT p.id, p.prescription_number, p.issue_date, p.valid_until,
              p.diagnosis_summary, p.instructions, p.signed,
              u.full_name AS doctor_name, pt.name AS prescription_type_name
       FROM prescriptions p
       LEFT JOIN users u ON u.id = p.doctor_id
       LEFT JOIN prescription_types pt ON pt.id = p.prescription_type_id
       WHERE p.patient_id = $1
       ORDER BY p.issue_date DESC
       LIMIT $2 OFFSET $3`,
      [patientId, limit, offset]
    );

    const itemsByPrescription = await this.loadPrescriptionItems(
      result.rows.map((row) => row.id)
    );
    return result.rows.map((row) => ({
      ...row,
      items: itemsByPrescription.get(row.id) || [],
    }));
  }

  async findPrescriptionForPatient(
    patientId: string,
    prescriptionId: string
  ): Promise<PortalPrescription | null> {
    const result = await this.pool.query(
      `SELECT p.id, p.prescription_number, p.issue_date, p.valid_until,
              p.diagnosis_summary, p.instructions, p.signed,
              u.full_name AS doctor_name, pt.name AS prescription_type_name
       FROM prescriptions p
       LEFT JOIN users u ON u.id = p.doctor_id
       LEFT JOIN prescription_types pt ON pt.id = p.prescription_type_id
       WHERE p.patient_id = $1 AND p.id = $2`,
      [patientId, prescriptionId]
    );
    if (result.rows.length === 0) return null;

    const itemsByPrescription = await this.loadPrescriptionItems([result.rows[0].id]);
    return {
      ...result.rows[0],
      items: itemsByPrescription.get(result.rows[0].id) || [],
    };
  }

  private async loadPayments(invoiceIds: string[]): Promise<Map<string, PortalPayment[]>> {
    const byInvoice = new Map<string, PortalPayment[]>();
    if (invoiceIds.length === 0) return byInvoice;

    const result = await this.pool.query(
      `SELECT id, invoice_id, amount, currency, amount_in_invoice_currency, method, paid_at
       FROM payments
       WHERE invoice_id = ANY($1::uuid[])
       ORDER BY paid_at ASC`,
      [invoiceIds]
    );

    for (const row of result.rows) {
      const list = byInvoice.get(row.invoice_id) || [];
      list.push({
        id: row.id,
        amount: toNumber(row.amount),
        currency: row.currency,
        amount_in_invoice_currency: toNumber(row.amount_in_invoice_currency),
        method: row.method,
        paid_at: row.paid_at,
      });
      byInvoice.set(row.invoice_id, list);
    }
    return byInvoice;
  }

  private mapInvoice(row: any, payments: PortalPayment[]): PortalInvoice {
    const total = toNumber(row.total);
    const paidAmount = payments.reduce(
      (sum, payment) =>
        Math.round((sum + payment.amount_in_invoice_currency + Number.EPSILON) * 100) / 100,
      0
    );
    return {
      id: row.id,
      invoice_number: row.invoice_number,
      issue_date: row.issue_date,
      due_date: row.due_date,
      subtotal: toNumber(row.subtotal),
      tax_amount: toNumber(row.tax_amount),
      retention_amount: toNumber(row.retention_amount),
      total,
      currency: row.currency,
      status: row.status,
      seniat_authorization_number: row.seniat_authorization_number,
      seniat_control_code: row.seniat_control_code,
      paid_amount: paidAmount,
      balance_due: Math.max(0, Math.round((total - paidAmount + Number.EPSILON) * 100) / 100),
      payments,
    };
  }

  async listInvoices(
    patientId: string,
    options: PortalListOptions
  ): Promise<PortalInvoice[]> {
    const limit = Math.min(Math.max(options.limit ?? 20, 1), 100);
    const offset = Math.max(options.offset ?? 0, 0);

    const result = await this.pool.query(
      `SELECT id, invoice_number, issue_date, due_date, subtotal, tax_amount,
              retention_amount, total, currency, status,
              seniat_authorization_number, seniat_control_code
       FROM invoices
       WHERE patient_id = $1
       ORDER BY issue_date DESC
       LIMIT $2 OFFSET $3`,
      [patientId, limit, offset]
    );

    const paymentsByInvoice = await this.loadPayments(result.rows.map((row) => row.id));
    return result.rows.map((row) =>
      this.mapInvoice(row, paymentsByInvoice.get(row.id) || [])
    );
  }

  async findInvoiceForPatient(
    patientId: string,
    invoiceId: string
  ): Promise<PortalInvoice | null> {
    const result = await this.pool.query(
      `SELECT id, invoice_number, issue_date, due_date, subtotal, tax_amount,
              retention_amount, total, currency, status,
              seniat_authorization_number, seniat_control_code
       FROM invoices
       WHERE patient_id = $1 AND id = $2`,
      [patientId, invoiceId]
    );
    if (result.rows.length === 0) return null;

    const paymentsByInvoice = await this.loadPayments([result.rows[0].id]);
    return this.mapInvoice(result.rows[0], paymentsByInvoice.get(result.rows[0].id) || []);
  }

  async updateConsents(
    patientId: string,
    input: PortalConsentUpdate
  ): Promise<PortalProfile | null> {
    const fields: string[] = [];
    const values: any[] = [];
    let index = 1;

    for (const key of ['consent_whatsapp', 'consent_marketing'] as const) {
      if (input[key] !== undefined) {
        fields.push(`${key} = $${index++}`);
        values.push(input[key]);
      }
    }
    if (fields.length === 0) return this.getProfile(patientId);

    fields.push('updated_at = NOW()');
    values.push(patientId);
    const result = await this.pool.query(
      `UPDATE patients
       SET ${fields.join(', ')}
       WHERE id = $${index} AND deleted_at IS NULL
       RETURNING id, full_name, cedula, email, whatsapp,
                 consent_data_processing, consent_marketing, consent_whatsapp`,
      values
    );
    return result.rows[0] ?? null;
  }

  async recordConsentEvent(
    patientId: string,
    consentType: 'whatsapp' | 'marketing',
    granted: boolean,
    userAgent?: string
  ): Promise<void> {
    await this.pool.query(
      `INSERT INTO patient_consents
         (patient_id, consent_type, version, granted, granted_at, revoked_at, user_agent)
       VALUES ($1, $2, '1.0', $3, $4, $5, $6)`,
      [
        patientId,
        consentType,
        granted,
        granted ? new Date() : null,
        granted ? null : new Date(),
        userAgent ? userAgent.slice(0, 500) : null,
      ]
    );
  }
}
