/**
 * Interfaz del repositorio de administración del sistema
 * 
 * Principio DIP: Los servicios dependen de esta abstracción.
 * Principio ISP: Solo expone métodos del dominio de administración.
 * Principio LSP: Cualquier implementación es sustituible.
 */

import {
  User,
  CreateUserInput,
  UpdateUserInput,
  UserFilters,
  UserListResult,
  UserResult,
  SystemConfig,
  SystemConfigInput,
  AuditLogEntry,
  AuditLogFilters,
  AuditLogListResult,
  AdminStats,
} from './admin.types';

export interface IAdminRepository {
  // Users
  createUser(input: CreateUserInput): Promise<User>;
  getUserById(id: string): Promise<User | null>;
  getUserByEmail(email: string): Promise<User | null>;
  updateUser(id: string, input: UpdateUserInput): Promise<User | null>;
  deactivateUser(id: string): Promise<boolean>;
  listUsers(filters: UserFilters): Promise<UserListResult>;
  userExists(email: string, excludeId?: string): Promise<boolean>;
  cedulaExists(cedula: string, excludeId?: string): Promise<boolean>;

  // System Config
  getSystemConfig(key: string): Promise<SystemConfig | null>;
  setSystemConfig(input: SystemConfigInput): Promise<SystemConfig>;
  listSystemConfigs(): Promise<SystemConfig[]>;

  // Audit Logs
  createAuditLog(
    userId: string | null,
    action: string,
    tableName?: string,
    recordId?: string,
    oldValues?: any,
    newValues?: any,
    ipAddress?: string
  ): Promise<AuditLogEntry>;
  listAuditLogs(filters: AuditLogFilters): Promise<AuditLogListResult>;

  // Stats
  getAdminStats(): Promise<AdminStats>;
}