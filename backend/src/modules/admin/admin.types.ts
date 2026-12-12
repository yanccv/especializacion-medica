/**
 * Tipos e interfaces del módulo Admin (Administración del sistema)
 * Medical-System — Consultorio Médico Especializado (Venezuela)
 * 
 * Principio ISP: Interfaces específicas para el dominio de administración.
 */

export type UserRole = 'administrador' | 'medico_titular' | 'asistente' | 'patient';

export interface User {
  id: string;
  email: string;
  password_hash: string;
  full_name: string;
  cedula: string;
  rif?: string;
  role_id: string;
  role_name: string;
  clinic_config_id?: string;
  license_number?: string;
  mpps_registration?: string;
  phone?: string;
  whatsapp?: string;
  address?: string;
  time_zone: string;
  is_active: boolean;
  email_verified_at?: Date;
  created_at: Date;
  updated_at: Date;
  deleted_at?: Date;
}

export interface CreateUserInput {
  email: string;
  password: string;
  full_name: string;
  cedula: string;
  rif?: string;
  role_id: string;
  clinic_config_id?: string;
  license_number?: string;
  mpps_registration?: string;
  phone?: string;
  whatsapp?: string;
  address?: string;
  time_zone?: string;
}

export interface UpdateUserInput {
  email?: string;
  full_name?: string;
  cedula?: string;
  rif?: string;
  role_id?: string;
  clinic_config_id?: string;
  license_number?: string;
  mpps_registration?: string;
  phone?: string;
  whatsapp?: string;
  address?: string;
  time_zone?: string;
  is_active?: boolean;
}

export interface UserFilters {
  role_id?: string;
  is_active?: boolean;
  clinic_config_id?: string;
  search?: string;
  limit?: number;
  offset?: number;
}

export interface UserListResult {
  users: User[];
  total: number;
  limit: number;
  offset: number;
}

export interface UserResult {
  user: User | null;
  error?: string;
}

export interface SystemConfig {
  id: string;
  key: string;
  value: string;
  description?: string;
  updated_at: Date;
}

export interface SystemConfigInput {
  key: string;
  value: string;
  description?: string;
}

export interface AuditLogEntry {
  id: string;
  user_id?: string;
  action: string;
  table_name?: string;
  record_id?: string;
  old_values?: any;
  new_values?: any;
  ip_address?: string;
  created_at: Date;
}

export interface AuditLogFilters {
  user_id?: string;
  action?: string;
  table_name?: string;
  date_from?: string | Date;
  date_to?: string | Date;
  limit?: number;
  offset?: number;
}

export interface AuditLogListResult {
  logs: AuditLogEntry[];
  total: number;
  limit: number;
  offset: number;
}

export interface AdminStats {
  total_users: number;
  total_patients: number;
  total_appointments: number;
  total_consultations: number;
  total_invoices: number;
  total_revenue: number;
  appointments_today: number;
  invoices_this_month: number;
  revenue_this_month: number;
}

// ============================================================================
// Roles y Permisos (Tarea 1.11)
// ============================================================================

export interface Role {
  id: string;
  name: string;
  description?: string;
  is_system: boolean;
  is_active: boolean;
  created_at: Date;
  updated_at: Date;
}

export interface Permission {
  id: string;
  name: string;
  resource: string;
  action: string;
  description?: string;
  created_at: Date;
}

export interface RoleWithPermissions extends Role {
  permissions: Permission[];
}

export interface CreateRoleInput {
  name: string;
  description?: string;
  permission_ids?: string[];
}

export interface UpdateRoleInput {
  name?: string;
  description?: string;
  is_active?: boolean;
}

export interface RoleResult {
  role: Role | null;
  error?: string;
}

export interface RoleDetailResult {
  role: RoleWithPermissions | null;
  error?: string;
}