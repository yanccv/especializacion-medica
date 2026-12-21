import {
  CreatePrescriptionRecordInput,
  PrescriptionDetail,
  PrescriptionFilters,
  PrescriptionListResult,
} from './prescriptions.types';

export interface IPrescriptionRepository {
  list(filters?: PrescriptionFilters): Promise<PrescriptionListResult>;
  findById(id: string): Promise<PrescriptionDetail | null>;
  create(input: CreatePrescriptionRecordInput): Promise<PrescriptionDetail>;
  /** Incrementa `renewal_count` sólo si aún no se alcanzó `max_renewals`. */
  renew(id: string): Promise<PrescriptionDetail | null>;
  /** Marca canales de envío realizados. */
  markSent(id: string, channels: { email?: boolean; whatsapp?: boolean }): Promise<void>;
}
