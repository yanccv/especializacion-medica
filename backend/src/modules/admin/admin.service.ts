/**
 * Servicio de administración del sistema — Lógica de negocio
 * Medical-System — Consultorio Médico Especializado (Venezuela)
 * 
 * Principio SRP: Solo maneja reglas de negocio de administración.
 * Principio DIP: Depende de IAdminRepository (abstracción).
 * Principio OCP: Se pueden agregar nuevas reglas sin modificar el servicio.
 */

import { IAdminRepository } from './admin.repository.interface';
import {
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
  Role,
  Permission,
  CreateRoleInput,
  UpdateRoleInput,
  RoleResult,
  RoleDetailResult,
} from './admin.types';
import { hashPassword } from '../auth/password.utils';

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

      const password_hash = await hashPassword(input.password);
      const user = await this.repository.createUser({ ...input, password: password_hash });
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

  // ============================================================================
  // Roles & Permissions (Tarea 1.11)
  // ============================================================================

  /**
   * Lista los roles registrados
   */
  async listRoles(includeInactive = false): Promise<{ roles: Role[]; error?: string }> {
    try {
      const roles = await this.repository.listRoles(includeInactive);
      return { roles };
    } catch (error: any) {
      return { roles: [], error: error.message };
    }
  }

  /**
   * Crea un nuevo rol personalizado (nunca como rol de sistema)
   */
  async createRole(input: CreateRoleInput): Promise<RoleResult> {
    try {
      const trimmedName = input.name?.trim() ?? '';
      if (trimmedName.length < 2 || trimmedName.length > 50) {
        return { role: null, error: 'El nombre del rol debe tener entre 2 y 50 caracteres' };
      }

      const exists = await this.repository.roleExists(trimmedName);
      if (exists) {
        return { role: null, error: 'Ya existe un rol con este nombre' };
      }

      const uniquePermissionIds = input.permission_ids
        ? Array.from(new Set(input.permission_ids.map((id) => id.trim()).filter(Boolean)))
        : [];

      if (uniquePermissionIds.length > 0) {
        const found = await this.repository.findPermissionsByIds(uniquePermissionIds);
        if (found.length !== uniquePermissionIds.length) {
          return { role: null, error: 'Uno o más permisos especificados no existen' };
        }
      }

      const role = await this.repository.createRole({
        name: trimmedName,
        description: input.description?.trim(),
      });

      if (uniquePermissionIds.length > 0) {
        await this.repository.assignPermissionsToRole(role.id, uniquePermissionIds);
      }

      return { role };
    } catch (error: any) {
      return { role: null, error: error.message };
    }
  }

  /**
   * Obtiene el detalle de un rol junto con sus permisos
   */
  async getRoleById(id: string): Promise<RoleDetailResult> {
    try {
      if (!id) {
        return { role: null, error: 'ID de rol es requerido' };
      }

      const role = await this.repository.getRoleById(id);
      if (!role) {
        return { role: null, error: 'Rol no encontrado' };
      }

      return { role };
    } catch (error: any) {
      return { role: null, error: error.message };
    }
  }

  /**
   * Actualiza nombre y descripción de un rol
   */
  async updateRole(id: string, input: UpdateRoleInput): Promise<RoleResult> {
    try {
      const existing = await this.repository.getRoleById(id);
      if (!existing) {
        return { role: null, error: 'Rol no encontrado' };
      }

      if (existing.is_system) {
        if (input.name !== undefined && input.name.trim() !== existing.name) {
          return { role: null, error: 'No se puede renombrar un rol del sistema' };
        }
        if (input.is_active === false) {
          return { role: null, error: 'No se puede desactivar un rol del sistema' };
        }
      }

      const payload: UpdateRoleInput = { ...input };

      if (input.name !== undefined) {
        const trimmedName = input.name.trim();
        if (trimmedName.length < 2 || trimmedName.length > 50) {
          return { role: null, error: 'El nombre del rol debe tener entre 2 y 50 caracteres' };
        }
        if (trimmedName.toLowerCase() !== existing.name.toLowerCase()) {
          const exists = await this.repository.roleExists(trimmedName, id);
          if (exists) {
            return { role: null, error: 'Ya existe un rol con este nombre' };
          }
        }
        payload.name = trimmedName;
      }

      if (input.description !== undefined) {
        payload.description = input.description.trim();
      }

      const role = await this.repository.updateRole(id, payload);
      if (!role) {
        return { role: null, error: 'No se pudo actualizar el rol' };
      }

      return { role };
    } catch (error: any) {
      return { role: null, error: error.message };
    }
  }

  /**
   * Elimina un rol personalizado (protege roles de sistema y roles con usuarios)
   */
  async deleteRole(id: string): Promise<{ success: boolean; error?: string }> {
    try {
      const existing = await this.repository.getRoleById(id);
      if (!existing) {
        return { success: false, error: 'Rol no encontrado' };
      }

      if (existing.is_system) {
        return { success: false, error: 'No se pueden eliminar roles del sistema' };
      }

      const usersCount = await this.repository.countUsersByRole(id);
      if (usersCount > 0) {
        return { success: false, error: 'No se puede eliminar un rol con usuarios asignados' };
      }

      const deleted = await this.repository.deleteRole(id);
      if (!deleted) {
        return { success: false, error: 'No se pudo eliminar el rol' };
      }

      return { success: true };
    } catch (error: any) {
      return { success: false, error: error.message };
    }
  }

  /**
   * Lista todos los permisos disponibles (opcionalmente filtrados por recurso)
   */
  async listPermissions(resource?: string): Promise<{ permissions: Permission[]; error?: string }> {
    try {
      const permissions = await this.repository.listPermissions(resource);
      return { permissions };
    } catch (error: any) {
      return { permissions: [], error: error.message };
    }
  }

  /**
   * Lista los permisos asignados a un rol
   */
  async getRolePermissions(roleId: string): Promise<{ permissions: Permission[]; error?: string }> {
    try {
      const existing = await this.repository.getRoleById(roleId);
      if (!existing) {
        return { permissions: [], error: 'Rol no encontrado' };
      }

      const permissions = await this.repository.getRolePermissions(roleId);
      return { permissions };
    } catch (error: any) {
      return { permissions: [], error: error.message };
    }
  }

  /**
   * Asigna uno o más permisos a un rol
   */
  async assignPermissionsToRole(
    roleId: string,
    permissionIds: string[]
  ): Promise<{ permissions: Permission[]; error?: string }> {
    try {
      const existing = await this.repository.getRoleById(roleId);
      if (!existing) {
        return { permissions: [], error: 'Rol no encontrado' };
      }

      const uniqueIds = Array.from(
        new Set((permissionIds || []).map((id) => id?.trim()).filter(Boolean))
      );

      if (uniqueIds.length === 0) {
        return { permissions: [], error: 'Debe proporcionar al menos un permiso' };
      }

      const found = await this.repository.findPermissionsByIds(uniqueIds);
      if (found.length !== uniqueIds.length) {
        return { permissions: [], error: 'Uno o más permisos especificados no existen' };
      }

      const permissions = await this.repository.assignPermissionsToRole(roleId, uniqueIds);
      return { permissions };
    } catch (error: any) {
      return { permissions: [], error: error.message };
    }
  }

  /**
   * Revoca un permiso de un rol
   */
  async revokePermissionFromRole(
    roleId: string,
    permissionId: string
  ): Promise<{ success: boolean; error?: string }> {
    try {
      const existing = await this.repository.getRoleById(roleId);
      if (!existing) {
        return { success: false, error: 'Rol no encontrado' };
      }

      if (!permissionId) {
        return { success: false, error: 'ID de permiso es requerido' };
      }

      const revoked = await this.repository.revokePermissionFromRole(roleId, permissionId);
      if (!revoked) {
        return { success: false, error: 'Permiso no asignado a este rol' };
      }

      return { success: true };
    } catch (error: any) {
      return { success: false, error: error.message };
    }
  }
}