/**
 * Interfaz del repositorio de notificaciones
 * 
 * Principio DIP: Los servicios dependen de esta abstracción.
 * Principio ISP: Solo expone métodos del dominio de notificaciones.
 * Principio LSP: Cualquier implementación es sustituible.
 */

import {
  NotificationTemplate,
  CreateNotificationTemplateInput,
  NotificationLog,
  CreateNotificationLogInput,
  NotificationFilters,
  NotificationListResult,
} from './notifications.types';

export interface INotificationRepository {
  // Templates
  createTemplate(input: CreateNotificationTemplateInput): Promise<NotificationTemplate>;
  getTemplate(id: string): Promise<NotificationTemplate | null>;
  getTemplateByNameAndChannel(
    name: string,
    channel: string
  ): Promise<NotificationTemplate | null>;
  listTemplates(channel?: string): Promise<NotificationTemplate[]>;

  // Logs
  createLog(input: CreateNotificationLogInput): Promise<NotificationLog>;
  getLog(id: string): Promise<NotificationLog | null>;
  findByProviderMessageId(providerMessageId: string): Promise<NotificationLog | null>;
  listLogs(filters: NotificationFilters): Promise<NotificationListResult>;
  updateLogStatus(
    id: string,
    status: string,
    providerMessageId?: string,
    providerStatus?: string,
    errorMessage?: string
  ): Promise<void>;
}