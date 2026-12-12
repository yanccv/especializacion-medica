/**
 * Servicio de notificaciones — Lógica de negocio
 * Medical-System — Consultorio Médico Especializado (Venezuela)
 * 
 * Principio SRP: Solo maneja reglas de negocio de notificaciones.
 * Principio DIP: Depende de INotificationRepository (abstracción).
 * Principio OCP: Se pueden agregar nuevos canales de notificación sin modificar el servicio existente.
 */

import { INotificationRepository } from './notifications.repository.interface';
import {
  NotificationTemplate,
  CreateNotificationTemplateInput,
  NotificationLog,
  CreateNotificationLogInput,
  NotificationFilters,
  NotificationListResult,
  EmailSendInput,
  EmailSendResult,
} from './notifications.types';

export interface EmailProvider {
  send(input: EmailSendInput): Promise<EmailSendResult>;
}

/**
 * Proveedor de correo por defecto (simulado para desarrollo)
 * En producción, se inyectaría un proveedor real (SendGrid, Mailgun, Amazon SES, etc.)
 */
export class MockEmailProvider implements EmailProvider {
  async send(input: EmailSendInput): Promise<EmailSendResult> {
    // Simular envío de correo
    console.log(`📧 [MOCK EMAIL] Enviando a: ${input.to}`);
    console.log(`   Asunto: ${input.subject}`);
    console.log(`   Cuerpo: ${input.body.substring(0, 50)}...`);
    
    // Simular delay de red
    await new Promise((resolve) => setTimeout(resolve, 100));
    
    return {
      success: true,
      message_id: `msg_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
    };
  }
}

export class NotificationService {
  constructor(
    private readonly repository: INotificationRepository,
    private readonly emailProvider: EmailProvider
  ) {}

  // ============================================================================
  // Templates
  // ============================================================================

  /**
   * Crea una plantilla de notificación
   */
  async createTemplate(
    input: CreateNotificationTemplateInput
  ): Promise<{ template: NotificationTemplate | null; error?: string }> {
    try {
      if (!input.name || input.name.trim().length === 0) {
        return { template: null, error: 'Nombre de plantilla es requerido' };
      }

      if (!input.body_template || input.body_template.trim().length === 0) {
        return { template: null, error: 'Cuerpo de plantilla es requerido' };
      }

      const template = await this.repository.createTemplate(input);
      return { template };
    } catch (error: any) {
      return { template: null, error: error.message };
    }
  }

  /**
   * Obtiene una plantilla por su ID
   */
  async getTemplate(id: string): Promise<{ template: NotificationTemplate | null; error?: string }> {
    try {
      const template = await this.repository.getTemplate(id);
      if (!template) {
        return { template: null, error: 'Plantilla no encontrada' };
      }
      return { template };
    } catch (error: any) {
      return { template: null, error: error.message };
    }
  }

  /**
   * Obtiene una plantilla por nombre y canal
   */
  async getTemplateByNameAndChannel(
    name: string,
    channel: string
  ): Promise<{ template: NotificationTemplate | null; error?: string }> {
    try {
      const template = await this.repository.getTemplateByNameAndChannel(
        name,
        channel
      );
      if (!template) {
        return { template: null, error: 'Plantilla no encontrada' };
      }
      return { template };
    } catch (error: any) {
      return { template: null, error: error.message };
    }
  }

  /**
   * Lista plantillas activas
   */
  async listTemplates(channel?: string): Promise<{ templates: NotificationTemplate[]; error?: string }> {
    try {
      const templates = await this.repository.listTemplates(channel);
      return { templates };
    } catch (error: any) {
      return { templates: [], error: error.message };
    }
  }

  // ============================================================================
  // Email sending
  // ============================================================================

  /**
   * Envía un correo electrónico
   */
  async sendEmail(input: EmailSendInput): Promise<EmailSendResult> {
    try {
      if (!input.to || !input.subject || !input.body) {
        return {
          success: false,
          error: 'Destinatario, asunto y cuerpo son requeridos',
        };
      }

      // Validar formato de email
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailRegex.test(input.to)) {
        return {
          success: false,
          error: 'Formato de correo electrónico inválido',
        };
      }

      return await this.emailProvider.send(input);
    } catch (error: any) {
      return {
        success: false,
        error: error.message,
      };
    }
  }

  /**
   * Renderiza una plantilla reemplazando variables
   * @param template - Plantilla con variables {{variable}}
   * @param values - Valores para reemplazar
   * @returns Cuerpo renderizado
   */
  renderTemplate(
    template: string,
    values: Record<string, string>
  ): string {
    let result = template;
    for (const [key, value] of Object.entries(values)) {
      result = result.replace(new RegExp(`{{${key}}}`, 'g'), value);
    }
    return result;
  }

  /**
   * Envía una notificación por correo usando una plantilla
   */
  async sendEmailWithTemplate(
    template: NotificationTemplate,
    recipient: string,
    templateValues: Record<string, string>,
    patientId?: string,
    appointmentId?: string,
    invoiceId?: string,
    prescriptionId?: string
  ): Promise<{ log: NotificationLog | null; error?: string }> {
    try {
      // Renderizar el cuerpo de la plantilla
      const body = this.renderTemplate(template.body_template, templateValues);
      const subject = template.subject
        ? this.renderTemplate(template.subject, templateValues)
        : undefined;

      // Crear log de notificación (estado pending)
      const log = await this.repository.createLog({
        patient_id: patientId,
        appointment_id: appointmentId,
        invoice_id: invoiceId,
        prescription_id: prescriptionId,
        channel: 'email',
        recipient,
        template_id: template.id,
        subject,
        body,
      });

      // Enviar el correo
      const sendResult = await this.emailProvider.send({
        to: recipient,
        subject: subject || '',
        body,
        html: body,
      });

      // Actualizar el log con el resultado
      if (sendResult.success) {
        await this.repository.updateLogStatus(
          log.id,
          'sent',
          sendResult.message_id
        );
        log.status = 'sent';
        log.provider_message_id = sendResult.message_id;
      } else {
        await this.repository.updateLogStatus(
          log.id,
          'failed',
          undefined,
          undefined,
          sendResult.error
        );
        log.status = 'failed';
        log.error_message = sendResult.error;
      }

      return { log };
    } catch (error: any) {
      return { log: null, error: error.message };
    }
  }

  // ============================================================================
  // Logs
  // ============================================================================

  /**
   * Crea un log de notificación genérico
   */
  async createLog(
    input: CreateNotificationLogInput
  ): Promise<{ log: NotificationLog | null; error?: string }> {
    try {
      if (!input.recipient || input.recipient.trim().length === 0) {
        return { log: null, error: 'Destinatario es requerido' };
      }

      if (!input.body || input.body.trim().length === 0) {
        return { log: null, error: 'Cuerpo del mensaje es requerido' };
      }

      const log = await this.repository.createLog(input);
      return { log };
    } catch (error: any) {
      return { log: null, error: error.message };
    }
  }

  /**
   * Obtiene un log por su ID
   */
  async getLog(id: string): Promise<{ log: NotificationLog | null; error?: string }> {
    try {
      const log = await this.repository.getLog(id);
      if (!log) {
        return { log: null, error: 'Notificación no encontrada' };
      }
      return { log };
    } catch (error: any) {
      return { log: null, error: error.message };
    }
  }

  /**
   * Lista logs de notificación con filtros y paginación
   */
  async listLogs(filters: NotificationFilters): Promise<NotificationListResult> {
    return this.repository.listLogs(filters);
  }

  /**
   * Actualiza el estado de una notificación (llamado por webhooks de proveedores)
   */
  async updateLogStatus(
    id: string,
    status: string,
    providerMessageId?: string,
    providerStatus?: string,
    errorMessage?: string
  ): Promise<{ success: boolean; error?: string }> {
    try {
      await this.repository.updateLogStatus(
        id,
        status,
        providerMessageId,
        providerStatus,
        errorMessage
      );
      return { success: true };
    } catch (error: any) {
      return { success: false, error: error.message };
    }
  }
}