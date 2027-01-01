/**
 * Servicio del portal del paciente — lógica de negocio
 * Medical-System — Consultorio Médico Especializado (Venezuela)
 *
 * Principio SRP: autenticación del paciente, emisión/verificación de tokens y
 * acceso acotado a sus propios datos. Nunca acepta un patient_id del cliente:
 * todo se deriva del token verificado.
 */

import { IPatientPortalRepository } from './patient-portal.repository.interface';
import {
  createPortalAccessToken,
  createPortalLoginRateLimiter,
  derivePortalSecret,
  normalizePortalConsentInput,
  normalizePortalLoginInput,
  verifyPortalAccessToken,
} from './patient-portal.helpers';
import {
  PortalAppointment,
  PortalAuditEvent,
  PortalConsentUpdate,
  PortalInvoice,
  PortalListOptions,
  PortalLoginInput,
  PortalLoginResult,
  PortalPrescription,
  PortalProfile,
} from './patient-portal.types';

export const PORTAL_TOKEN_TTL_MS = 30 * 60 * 1000; // 30 minutos
const MAX_LOGIN_ATTEMPTS_PER_WINDOW = 6;
const LOGIN_RATE_WINDOW_MS = 10 * 60 * 1000;

export interface PatientPortalServiceOptions {
  secret: string;
  tokenTtlMs?: number;
  now?: () => number;
  rateLimiter?: ReturnType<typeof createPortalLoginRateLimiter>;
  audit?: (event: PortalAuditEvent) => Promise<void> | void;
}

function clampPagination(options: PortalListOptions): PortalListOptions {
  const limit = Math.min(Math.max(Number(options.limit) || 20, 1), 100);
  const offset = Math.max(Number(options.offset) || 0, 0);
  const scope =
    options.scope === 'upcoming' || options.scope === 'history' ? options.scope : undefined;
  return scope ? { limit, offset, scope } : { limit, offset };
}

export class PatientPortalService {
  private readonly secret: string;
  private readonly tokenTtlMs: number;
  private readonly now: () => number;
  private readonly rateLimiter: ReturnType<typeof createPortalLoginRateLimiter>;
  private readonly audit?: (event: PortalAuditEvent) => Promise<void> | void;

  constructor(
    private readonly repository: IPatientPortalRepository,
    options: PatientPortalServiceOptions
  ) {
    this.secret = derivePortalSecret(options.secret);
    this.tokenTtlMs = options.tokenTtlMs ?? PORTAL_TOKEN_TTL_MS;
    this.now = options.now ?? (() => Date.now());
    this.rateLimiter =
      options.rateLimiter ??
      createPortalLoginRateLimiter({
        windowMs: LOGIN_RATE_WINDOW_MS,
        maxAttempts: MAX_LOGIN_ATTEMPTS_PER_WINDOW,
      });
    this.audit = options.audit;
  }

  private async emitAudit(event: PortalAuditEvent): Promise<void> {
    if (!this.audit) return;
    try {
      await this.audit(event);
    } catch {
      // La auditoría no debe impedir la operación del portal.
    }
  }

  createTokenForPatient(patientId: string): string {
    return createPortalAccessToken(patientId, this.secret, this.tokenTtlMs, this.now());
  }

  verifyToken(token: string): string | null {
    return verifyPortalAccessToken(token, this.secret, this.now())?.patientId ?? null;
  }

  /**
   * Valida cédula + fecha de nacimiento contra la base de pacientes y emite un
   * token de sesión de corta duración. Mensajes genéricos para no filtrar
   * existencia de pacientes.
   */
  async login(input: PortalLoginInput, clientKey = 'unknown'): Promise<PortalLoginResult> {
    const rawCedula = `${String(input?.cedula_type ?? '')}-${String(input?.cedula_number ?? '')}`;
    const limiterKey = `${clientKey}|${rawCedula}`;
    const attempt = this.rateLimiter(limiterKey, this.now());
    if (!attempt.allowed) {
      await this.emitAudit({
        action: 'PATIENT_PORTAL_LOGIN_RATE_LIMITED',
        newValues: { cedula: rawCedula, retry_after_ms: attempt.retryAfterMs },
      });
      throw new Error('Demasiados intentos. Intente nuevamente más tarde');
    }

    let credentials;
    try {
      credentials = normalizePortalLoginInput(input);
    } catch (error: any) {
      await this.emitAudit({
        action: 'PATIENT_PORTAL_LOGIN_FAILED',
        newValues: { reason: 'invalid_input' },
      });
      throw new Error(error.message || 'Cédula o fecha de nacimiento inválidos');
    }

    const patient = await this.repository.findPatientByCredentials(credentials);
    if (!patient) {
      await this.emitAudit({
        action: 'PATIENT_PORTAL_LOGIN_FAILED',
        newValues: { cedula: `${credentials.cedula_type}-${credentials.cedula_number}` },
      });
      throw new Error('Cédula o fecha de nacimiento inválidos');
    }

    const accessToken = this.createTokenForPatient(patient.id);
    await this.emitAudit({
      action: 'PATIENT_PORTAL_LOGIN',
      tableName: 'patients',
      recordId: patient.id,
      newValues: { cedula: patient.cedula },
    });

    return {
      access_token: accessToken,
      expires_in: Math.ceil(this.tokenTtlMs / 1000),
      patient: {
        id: patient.id,
        full_name: patient.full_name,
        cedula: patient.cedula,
      },
    };
  }

  async getProfile(patientId: string): Promise<PortalProfile | null> {
    return this.repository.getProfile(patientId);
  }

  async listAppointments(patientId: string, options: PortalListOptions = {}): Promise<PortalAppointment[]> {
    return this.repository.listAppointments(patientId, clampPagination(options));
  }

  async listPrescriptions(patientId: string, options: PortalListOptions = {}): Promise<PortalPrescription[]> {
    return this.repository.listPrescriptions(patientId, clampPagination(options));
  }

  async getPrescription(patientId: string, prescriptionId: string): Promise<PortalPrescription | null> {
    return this.repository.findPrescriptionForPatient(patientId, prescriptionId);
  }

  async listInvoices(patientId: string, options: PortalListOptions = {}): Promise<PortalInvoice[]> {
    return this.repository.listInvoices(patientId, clampPagination(options));
  }

  async getInvoice(patientId: string, invoiceId: string): Promise<PortalInvoice | null> {
    return this.repository.findInvoiceForPatient(patientId, invoiceId);
  }

  async updateConsents(
    patientId: string,
    input: Record<string, unknown>,
    meta: { userAgent?: string } = {}
  ): Promise<PortalProfile | null> {
    const update: PortalConsentUpdate = normalizePortalConsentInput(input);
    const before = await this.repository.getProfile(patientId);
    const updated = await this.repository.updateConsents(patientId, update);
    if (!updated) {
      throw new Error('Paciente no encontrado');
    }

    for (const key of Object.keys(update) as Array<keyof PortalConsentUpdate>) {
      const granted = Boolean(update[key]);
      await this.repository.recordConsentEvent(
        patientId,
        key === 'consent_whatsapp' ? 'whatsapp' : 'marketing',
        granted,
        meta.userAgent
      );
    }

    await this.emitAudit({
      action: 'PATIENT_PORTAL_UPDATE_CONSENTS',
      tableName: 'patients',
      recordId: patientId,
      oldValues: before
        ? {
            consent_whatsapp: before.consent_whatsapp,
            consent_marketing: before.consent_marketing,
          }
        : undefined,
      newValues: update,
    });

    return updated;
  }
}
