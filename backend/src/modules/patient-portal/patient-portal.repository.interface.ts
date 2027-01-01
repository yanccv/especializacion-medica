/**
 * Contrato de persistencia del portal del paciente (DIP)
 * Medical-System — Consultorio Médico Especializado (Venezuela)
 */

import {
  NormalizedPortalLoginInput,
  PortalAppointment,
  PortalConsentUpdate,
  PortalInvoice,
  PortalPatientIdentity,
  PortalPrescription,
  PortalProfile,
  PortalListOptions,
} from './patient-portal.types';

export interface IPatientPortalRepository {
  findPatientByCredentials(
    input: NormalizedPortalLoginInput
  ): Promise<PortalPatientIdentity | null>;

  getProfile(patientId: string): Promise<PortalProfile | null>;

  listAppointments(
    patientId: string,
    options: PortalListOptions
  ): Promise<PortalAppointment[]>;

  listPrescriptions(
    patientId: string,
    options: PortalListOptions
  ): Promise<PortalPrescription[]>;

  findPrescriptionForPatient(
    patientId: string,
    prescriptionId: string
  ): Promise<PortalPrescription | null>;

  listInvoices(
    patientId: string,
    options: PortalListOptions
  ): Promise<PortalInvoice[]>;

  findInvoiceForPatient(
    patientId: string,
    invoiceId: string
  ): Promise<PortalInvoice | null>;

  updateConsents(
    patientId: string,
    input: PortalConsentUpdate
  ): Promise<PortalProfile | null>;

  recordConsentEvent(
    patientId: string,
    consentType: 'whatsapp' | 'marketing',
    granted: boolean,
    userAgent?: string
  ): Promise<void>;
}
