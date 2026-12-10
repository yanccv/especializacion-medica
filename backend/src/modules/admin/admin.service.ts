/**
 * Servicio de administración del sistema — Lógica de negocio
 * Medical-Vital — Consultorio Médico Especializado (Venezuela)
 * 
 * Principio SRP: Solo maneja reglas de negocio de administración.
 * Principio DIP: Depende de IAdminRepository (abstracción).
 * Principio OCP: Se pueden agregar nuevas reglas sin modificar el servicio.
 */

import {
  IAdminRepository,
  User,
  CreateUserInput,
  UpdateUserInput,
  UserResult,
  UserFilters,
  UserListResult,
  SystemConfig,
  SystemConfigInput,
  AuditLogEntry,
  AuditLogFilters,
  AuditLogListResult,
  AdminStats,
} from './admin.types';

export class AdminService {
  constructor(private readonly repository: IAdminRepository) {}

  // ============================================================================
  // Users
  // ============================================================================

  /**
   * Crea un nuevo usuario del sistema
   */
  async createUser(input: CreateUserInput): Promise<UserResult> {
    try {
      // Validar campos requeridos
      if (!input.email || !input.password || !input.full_name || !input.cedula || !input.role_id) {
        return { user: null, error: 'Email, contraseña, nombre, cédula y rol son requeridos' };
      }

      // Validar formato de email
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailRegex.test(input.email)) {
        return { user: null, error: 'Formato de correo electrónico inválido' };
      }

      // Validar contraseña
      if (input.password.length < 6) {
        return { user: null, error: 'La contraseña debe tener al menos 6 caracteres' };
      }

      // Verificar que el email no exista
      const emailExists = await this.repository.userExists(input.email);
      if (emailExists) {
        return { user: null, error: 'Ya existe un usuario con este correo electrónico' };
      }

      // Verificar que la cédula no exista
      const cedulaExists = await this.repository.cedulaExists(input.cedula);
      if (cedulaExists) {
        return { user: null, error: 'Ya existe un usuario con esta cédula' };
      }

      const user = await this.repository.createUser(input);
      return { user };
    } catch (error: any) {
      return { user: null, error: error.message };
    }
  }

  /**
   * Obtiene un usuario por su ID
   */
  async getUserById(id: string): Promise<UserResult> {
    try {
      if (!id) {
        return { user: null, error: 'ID de usuario es requerido' };
      }

      const user = await this.repository.getUserById(id);
      if (!user) {
        return { user: null, error: 'Usuario no encontrado' };
      }

      return { user };
    } catch (error: any) {
      return { user: null, error: error.message };
    }
  }

  /**
   * Obtiene un usuario por su email
   */
  async getUserByEmail(email: string): Promise<UserResult> {
    try {
      const user = await this.repository.getUserByEmail(email);
      if (!user) {
        return { user: null, error: 'Usuario no encontrado' };
      }

      return { user };
    } catch (error: any) {
      return { user: null, error: error.message };
    }
  }

  /**
   * Actualiza un usuario existente
   */
  async updateUser(id: string, input: UpdateUserInput): Promise<UserResult> {
    try {
      // Verificar que el usuario exista
      const existing = await this.repository.getUserById(id);
      if (!existing) {
        return { user: null, error: 'Usuario no encontrado' };
      }

      // Si se cambia el email, verificar que no exista
      if (input.email && input.email !== existing.email) {
        const emailExists = await this.repository.userExists(input.email, id);
        if (emailExists) {
          return { user: null, error: 'Ya existe un usuario con este correo electrónico' };
        }
      }

      // Si se cambia la cédula, verificar que no exista
      if (input.cedula && input.cedula !== existing.cedula) {
        const cedulaExists = await this.repository.cedulaExists(input.cedula, id);
        if (cedulaExists) {
          return { user: null, error: 'Ya existe un usuario con esta cédula' };
        }
      }

      const user = await this.repository.updateUser(id, input);
      if (!user) {
        return { user: null, error: 'No se pudo actualizar el usuario' };
      }

      return { user };
    } catch (error: any) {
      return { user: null, error: error.message };
    }
  }

  /**
   * Desactiva un usuario (soft delete)
   */
  async deactivateUser(id: string): Promise<{ success: boolean; error?: string }> {
    try {
      const existing = await this.repository.getUserById(id);
      if (!existing) {
        return { success: false, error: 'Usuario no encontrado' };
      }

      if (!existing.is_active) {
        return { success: false, error: 'El usuario ya está inactivo' };
      }

      const deactivated = await this.repository.deactivateUser(id);
      if (!deactivated) {
        return { success: false, error: 'No se pudo desactivar el usuario' };
      }

      return { success: true };
    } catch (error: any) {
      return { success: false, error: error.message };
    }
  }

  /**
   * Lista usuarios con filtros y paginación
   */
  async listUsers(filters: UserFilters): Promise<UserListResult> {
    return this.repository.listUsers(filters);
  }

  // ============================================================================
  // System Config
  // ============================================================================

  /**
   * Obtiene una configuración del sistema por su clave
   */
  async getSystemConfig(key: string): Promise<{ config: SystemConfig | null; error?: string }> {
    try {
      const config = await this.repository.getSystemConfig(key);
      if (!config) {
        return { config: null, error: 'Configuración no encontrada' };
      }

      return { config };
    } catch (error: any) {
      return { config: null, error: error.message };
    }
  }

  /**
   * Establece o actualiza una configuración del sistema
   */
  async setSystemConfig(input: SystemConfigInput): Promise<{ config: SystemConfig | null; error?: string }> {
    try {
      if (!input.key || input.key.trim().length === 0) {
        return { config: null, error: 'Clave de configuración es requerida' };
      }

      if (input.value === undefined) {
        return { config: null, error: 'Valor de configuración es requerido' };
      }

      const config = await this.repository.setSystemConfig(input);
      return { config };
    } catch (error: any) {
      return { config: null, error: error.message };
    }
  }

  /**
   * Lista todas las configuraciones del sistema
   */
  async listSystemConfigs(): Promise<{ configs: SystemConfig[]; error?: string }> {
    try {
      const configs = await this.repository.listSystemConfigs();
      return { configs };
    } catch (error: any) {
      return { configs: [], error: error.message };
    }
  }

  // ============================================================================
  // Audit Logs
  // ============================================================================

  /**
   * Crea un log de auditoría
   */
  async createAuditLog(
    userId: string | null,
    action: string,
    tableName?: string,
    recordId?: string,
    oldValues?: any,
    newValues?: any,
    ipAddress?: string
  ): Promise<{ log: AuditLogEntry | null; error?: string }> {
    try {
      if (!action || action.trim().length === 0) {
        return { log: null, error: 'Acción es requerida' };
      }

      const log = await this.repository.createAuditLog(
        userId,
        action,
        tableName,
        recordId,
        oldValues,
        newValues,
        ipAddress
      );

      return { log };
    } catch (error: any) {
      return { log: null, error: error.message };
    }
  }

  /**
   * Lista logs de auditoría con filtros y paginación
   */
  async listAuditLogs(filters: AuditLogFilters): Promise<AuditLogListResult> {
    return this.repository.listAuditLogs(filters);
  }

  // ============================================================================
  // Stats
  // ============================================================================

  /**
   * Obtiene estadísticas administrativas del consultorio
   */
  async getAdminStats(): Promise<{ stats: AdminStats | null; error?: string }> {
    try {
      const stats = await this.repository.getAdminStats();
      return { stats };
    } catch (error: any) {
      return { stats: null, error: error.message };
    }
  }
}