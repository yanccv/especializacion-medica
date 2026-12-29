/**
 * Servicio de facturación — Lógica de negocio
 * Medical-System — Consultorio Médico Especializado (Venezuela)
 * 
 * Principio SRP: Solo maneja reglas de negocio de facturas.
 * Principio DIP: Depende de IInvoiceRepository (abstracción).
 * Principio OCP: Se pueden agregar nuevas reglas de validación sin modificar el servicio.
 */

import { IInvoiceRepository } from './invoices.repository.interface';
import { IMedicalServiceRepository } from '../medical-services/medical-services.repository.interface';
import { buildInvoiceQrData } from './invoice-qr';
import { calculateInvoiceTaxes } from './invoices.tax';
import { normalizePaymentInput, PaymentCurrency } from './invoice-payments';
import {
  CreateInvoiceInput,
  UpdateInvoiceInput,
  InvoiceResult,
  InvoiceFilters,
  InvoiceListResult,
  InvoicePayment,
} from './invoices.types';

export class InvoiceService {
  constructor(
    private readonly repository: IInvoiceRepository,
    private readonly medicalServiceRepository?: IMedicalServiceRepository
  ) {}

  /**
   * Obtiene una factura por su ID
   */
  async getInvoiceById(id: string): Promise<InvoiceResult> {
    try {
      if (!id) {
        return { invoice: null, error: 'ID de factura es requerido' };
      }

      const invoice = await this.repository.findById(id);
      if (!invoice) {
        return { invoice: null, error: 'Factura no encontrada' };
      }

      return { invoice };
    } catch (error: any) {
      return { invoice: null, error: error.message };
    }
  }

  /**
   * Obtiene una factura por su número
   */
  async getInvoiceByNumber(invoice_number: string): Promise<InvoiceResult> {
    try {
      if (!invoice_number) {
        return { invoice: null, error: 'Número de factura es requerido' };
      }

      const invoice = await this.repository.findByNumber(invoice_number);
      if (!invoice) {
        return { invoice: null, error: 'Factura no encontrada' };
      }

      return { invoice };
    } catch (error: any) {
      return { invoice: null, error: error.message };
    }
  }

  /**
   * Crea una nueva factura
   * Valida que los datos requeridos estén presentes y que haya al menos un ítem
   */
  async createInvoice(
    input: CreateInvoiceInput,
    userId: string,
    clinicRif: string,
    defaultTaxRate = 16.00
  ): Promise<InvoiceResult> {
    // Validar campos requeridos
    if (!input.patient_id) {
      return { invoice: null, error: 'ID de paciente es requerido' };
    }

    if (!input.customer_name || input.customer_name.trim().length === 0) {
      return { invoice: null, error: 'Nombre del cliente es requerido' };
    }

    if (!input.items || input.items.length === 0) {
      return {
        invoice: null,
        error: 'La factura debe tener al menos un ítem',
      };
    }

    // Validar cada ítem: para servicios médicos solo se usa el nombre del catálogo
    for (const item of input.items) {
      if (item.medical_service_id && !item.description?.trim() && this.medicalServiceRepository) {
        const service = await this.medicalServiceRepository.findById(item.medical_service_id);
        if (service) item.description = service.name;
      }
      if (!item.medical_service_id && (!item.description || item.description.trim().length === 0)) {
        return {
          invoice: null,
          error: 'Cada ítem debe tener una descripción',
        };
      }
      if (!item.quantity || item.quantity <= 0) {
        return {
          invoice: null,
          error: 'La cantidad de cada ítem debe ser mayor a cero',
        };
      }
      if (!item.unit_price || item.unit_price < 0) {
        return {
          invoice: null,
          error: 'El precio unitario de cada ítem debe ser mayor o igual a cero',
        };
      }
    }

    try {
      const calculation = calculateInvoiceTaxes({
        items: input.items,
        defaultTaxRate: input.tax_rate ?? defaultTaxRate,
        retentionRate: input.retention_rate,
        retentionAmount: input.retention_amount,
      });

      const invoice = await this.repository.create(
        input,
        userId,
        clinicRif,
        calculation
      );
      return { invoice };
    } catch (error: any) {
      return { invoice: null, error: error.message };
    }
  }

  /**
   * Actualiza una factura existente
   * Solo se puede editar si está en estado 'draft'
   */
  async updateInvoice(
    id: string,
    input: UpdateInvoiceInput
  ): Promise<InvoiceResult> {
    // Verificar que la factura exista
    const existing = await this.repository.findById(id);
    if (!existing) {
      return { invoice: null, error: 'Factura no encontrada' };
    }

    // Solo se puede editar si está en borrador
    if (existing.status !== 'draft') {
      return {
        invoice: null,
        error: 'Solo se pueden editar facturas en estado borrador',
      };
    }

    try {
      const invoice = await this.repository.update(id, input);
      if (!invoice) {
        return { invoice: null, error: 'No se pudo actualizar la factura' };
      }
      return { invoice };
    } catch (error: any) {
      return { invoice: null, error: error.message };
    }
  }

  /**
   * Anula una factura
   * Solo se puede anular si no está pagada ni ya anulada
   */
  async annulInvoice(
    id: string,
    reason: string
  ): Promise<{ success: boolean; error?: string }> {
    try {
      if (!reason || reason.trim().length === 0) {
        return { success: false, error: 'Motivo de anulación es requerido' };
      }

      const existing = await this.repository.findById(id);
      if (!existing) {
        return { success: false, error: 'Factura no encontrada' };
      }

      if (existing.status === 'annulled') {
        return { success: false, error: 'La factura ya está anulada' };
      }

      if (existing.status === 'paid') {
        return {
          success: false,
          error: 'No se puede anular una factura ya pagada',
        };
      }

      const annulled = await this.repository.annul(id, reason.trim());
      if (!annulled) {
        return { success: false, error: 'No se pudo anular la factura' };
      }

      return { success: true };
    } catch (error: any) {
      return { success: false, error: error.message };
    }
  }

  /**
   * Autoriza una factura ante el SENIAT
   * Guarda el número de autorización y código de control
   */
  async authorizeWithSeniat(
    id: string,
    authorizationNumber: string,
    controlCode: string,
    authorizedAt: Date
  ): Promise<InvoiceResult> {
    try {
      if (!authorizationNumber) {
        return {
          invoice: null,
          error: 'Número de autorización SENIAT es requerido',
        };
      }

      if (!controlCode) {
        return {
          invoice: null,
          error: 'Código de control SENIAT es requerido',
        };
      }

      const existing = await this.repository.findById(id);
      if (!existing) {
        return { invoice: null, error: 'Factura no encontrada' };
      }

      if (existing.status === 'authorized') {
        return {
          invoice: null,
          error: 'La factura ya está autorizada por SENIAT',
        };
      }

      const qrData = buildInvoiceQrData({
        ...existing,
        seniat_authorization_number: authorizationNumber,
        seniat_control_code: controlCode,
        seniat_authorized_at: authorizedAt,
      });

      await this.repository.updateSeniatAuthorization(
        id,
        authorizationNumber,
        controlCode,
        authorizedAt,
        qrData
      );

      const invoice = await this.repository.findById(id);
      if (!invoice) {
        return { invoice: null, error: 'Factura no encontrada después de autorizar' };
      }

      return { invoice };
    } catch (error: any) {
      return { invoice: null, error: error.message };
    }
  }

  /**
   * Obtiene el historial de pagos de una factura
   */
  async getInvoicePayments(id: string): Promise<{ payments: InvoicePayment[]; error?: string }> {
    try {
      if (!id) return { payments: [], error: 'ID de factura es requerido' };
      const invoice = await this.repository.findById(id);
      if (!invoice) return { payments: [], error: 'Factura no encontrada' };
      return { payments: await this.repository.findPayments(id) };
    } catch (error: any) {
      return { payments: [], error: error.message };
    }
  }

  /**
   * Registra un pago (parcial o total) para una factura con método y moneda configurables
   */
  async recordPayment(
    id: string,
    amount: unknown,
    method: unknown,
    reference?: string,
    options: {
      currency?: unknown;
      notes?: unknown;
      exchange_rate?: unknown;
      paid_at?: unknown;
    } = {}
  ): Promise<InvoiceResult> {
    try {
      if (!id) {
        return { invoice: null, error: 'ID de factura es requerido' };
      }

      const existing = await this.repository.findById(id);
      if (!existing) {
        return { invoice: null, error: 'Factura no encontrada' };
      }

      if (existing.status === 'paid') {
        return { invoice: null, error: 'La factura ya está pagada' };
      }

      if (existing.status === 'annulled') {
        return { invoice: null, error: 'No se puede pagar una factura anulada' };
      }

      const normalized = normalizePaymentInput(
        { amount, method, reference, ...options },
        existing.currency as PaymentCurrency
      );

      const existingPayments = await this.repository.findPayments(id);
      const alreadyPaid = existingPayments.reduce(
        (sum, payment) => Math.round((sum + payment.amount_in_invoice_currency + Number.EPSILON) * 100) / 100,
        0
      );
      if (alreadyPaid + normalized.amount_in_invoice_currency > existing.total + 0.01) {
        return { invoice: null, error: 'El monto del pago excede el saldo pendiente de la factura' };
      }

      const result = await this.repository.recordPayment(id, normalized);
      if (!result) {
        return { invoice: null, error: 'No se pudo registrar el pago' };
      }

      return result;
    } catch (error: any) {
      return { invoice: null, error: error.message };
    }
  }

  /**
   * Lista facturas con filtros y paginación
   */
  async listInvoices(filters: InvoiceFilters): Promise<InvoiceListResult> {
    return this.repository.list(filters);
  }
}