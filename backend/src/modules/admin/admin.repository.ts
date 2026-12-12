/**
 * Implementación del repositorio de administración del sistema
 * Medical-System — Consultorio Médico Especializado (Venezuela)
 * 
 * Principio SRP: Solo maneja acceso a datos de administración.
 * Principio DIP: Implementa IAdminRepository (abstracción).
 * Principio LSP: Puede ser sustituida por cualquier otra implementación.
 */

import { Pool } from 'pg';
import { IAdminRepository } from './admin.repository.interface';
import {
  User,
  CreateUserInput,
  UpdateUserInput,
  UserFilters,
  UserListResult,
  SystemConfig,
  SystemConfigInput,
  AuditLogEntry,
  AuditLogFilters,
  AuditLogListResult,
  AdminStats,
  Role,
  RoleWithPermissions,
  Permission,
  CreateRoleInput,
  UpdateRoleInput,
} from './admin.types';

export class AdminRepository implements IAdminRepository {
  constructor(private readonly pool: Pool) {}

  // ============================================================================
  // Users
  // ============================================================================

  async createUser(input: CreateUserInput): Promise<User> {
    const query = `
      INSERT INTO users (
        email, password_hash, full_name, cedula, rif, role_id,
        clinic_config_id, license_number, mpps_registration,
        phone, whatsapp, address, time_zone
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)
      RETURNING id, email, password_hash, full_name, cedula, rif,
                role_id, clinic_config_id, license_number, mpps_registration,
                phone, whatsapp, address, time_zone, is_active,
                email_verified_at, created_at, updated_at, deleted_at
    `;
    const values = [
      input.email,
      input.password, // Ya viene hasheado desde el servicio
      input.full_name,
      input.cedula,
      input.rif ?? null,
      input.role_id,
      input.clinic_config_id ?? null,
      input.license_number ?? null,
      input.mpps_registration ?? null,
      input.phone ?? null,
      input.whatsapp ?? null,
      input.address ?? null,
      input.time_zone ?? 'America/Caracas',
    ];
    const result = await this.pool.query(query, values);
    return this.mapRowToUser(result.rows[0]);
  }

  async getUserById(id: string): Promise<User | null> {
    const query = `
      SELECT u.id, u.email, u.password_hash, u.full_name, u.cedula, u.rif,
             u.role_id, r.name AS role_name, u.clinic_config_id,
             u.license_number, u.mpps_registration, u.phone, u.whatsapp,
             u.address, u.time_zone, u.is_active, u.email_verified_at,
             u.created_at, u.updated_at, u.deleted_at
      FROM users u
      INNER JOIN roles r ON u.role_id = r.id
      WHERE u.id = $1 AND u.deleted_at IS NULL
    `;
    const result = await this.pool.query(query, [id]);
    if (result.rows.length === 0) return null;
    return this.mapRowToUser(result.rows[0]);
  }

  async getUserByEmail(email: string): Promise<User | null> {
    const query = `
      SELECT u.id, u.email, u.password_hash, u.full_name, u.cedula, u.rif,
             u.role_id, r.name AS role_name, u.clinic_config_id,
             u.license_number, u.mpps_registration, u.phone, u.whatsapp,
             u.address, u.time_zone, u.is_active, u.email_verified_at,
             u.created_at, u.updated_at, u.deleted_at
      FROM users u
      INNER JOIN roles r ON u.role_id = r.id
      WHERE u.email = $1 AND u.deleted_at IS NULL
    `;
    const result = await this.pool.query(query, [email]);
    if (result.rows.length === 0) return null;
    return this.mapRowToUser(result.rows[0]);
  }

  async updateUser(
    id: string,
    input: UpdateUserInput
  ): Promise<User | null> {
    const fields: string[] = [];
    const values: any[] = [];
    let paramIndex = 1;

    if (input.email !== undefined) {
      fields.push(`email = $${paramIndex++}`);
      values.push(input.email);
    }
    if (input.full_name !== undefined) {
      fields.push(`full_name = $${paramIndex++}`);
      values.push(input.full_name);
    }
    if (input.cedula !== undefined) {
      fields.push(`cedula = $${paramIndex++}`);
      values.push(input.cedula);
    }
    if (input.rif !== undefined) {
      fields.push(`rif = $${paramIndex++}`);
      values.push(input.rif);
    }
    if (input.role_id !== undefined) {
      fields.push(`role_id = $${paramIndex++}`);
      values.push(input.role_id);
    }
    if (input.clinic_config_id !== undefined) {
      fields.push(`clinic_config_id = $${paramIndex++}`);
      values.push(input.clinic_config_id);
    }
    if (input.license_number !== undefined) {
      fields.push(`license_number = $${paramIndex++}`);
      values.push(input.license_number);
    }
    if (input.mpps_registration !== undefined) {
      fields.push(`mpps_registration = $${paramIndex++}`);
      values.push(input.mpps_registration);
    }
    if (input.phone !== undefined) {
      fields.push(`phone = $${paramIndex++}`);
      values.push(input.phone);
    }
    if (input.whatsapp !== undefined) {
      fields.push(`whatsapp = $${paramIndex++}`);
      values.push(input.whatsapp);
    }
    if (input.address !== undefined) {
      fields.push(`address = $${paramIndex++}`);
      values.push(input.address);
    }
    if (input.time_zone !== undefined) {
      fields.push(`time_zone = $${paramIndex++}`);
      values.push(input.time_zone);
    }
    if (input.is_active !== undefined) {
      fields.push(`is_active = $${paramIndex++}`);
      values.push(input.is_active);
    }

    if (fields.length === 0) {
      return this.getUserById(id);
    }

    fields.push(`updated_at = NOW()`);
    values.push(id);

    const query = `
      UPDATE users
      SET ${fields.join(', ')}
      WHERE id = $${paramIndex} AND deleted_at IS NULL
      RETURNING id, email, password_hash, full_name, cedula, rif,
                role_id, clinic_config_id, license_number, mpps_registration,
                phone, whatsapp, address, time_zone, is_active,
                email_verified_at, created_at, updated_at, deleted_at
    `;

    const result = await this.pool.query(query, values);
    if (result.rows.length === 0) return null;
    return this.mapRowToUser(result.rows[0]);
  }

  async deactivateUser(id: string): Promise<boolean> {
    const query = `
      UPDATE users
      SET is_active = FALSE, deleted_at = NOW(), updated_at = NOW()
      WHERE id = $1 AND deleted_at IS NULL
      RETURNING id
    `;
    const result = await this.pool.query(query, [id]);
    return result.rows.length > 0;
  }

  async listUsers(filters: UserFilters): Promise<UserListResult> {
    const conditions: string[] = ['u.deleted_at IS NULL'];
    const values: any[] = [];
    let paramIndex = 1;

    if (filters.role_id) {
      conditions.push(`u.role_id = $${paramIndex++}`);
      values.push(filters.role_id);
    }
    if (filters.is_active !== undefined) {
      conditions.push(`u.is_active = $${paramIndex++}`);
      values.push(filters.is_active);
    }
    if (filters.clinic_config_id) {
      conditions.push(`u.clinic_config_id = $${paramIndex++}`);
      values.push(filters.clinic_config_id);
    }
    if (filters.search) {
      conditions.push(`(u.full_name ILIKE $${paramIndex++} OR u.email ILIKE $${paramIndex++} OR u.cedula ILIKE $${paramIndex++})`);
      values.push(`%${filters.search}%`, `%${filters.search}%`, `%${filters.search}%`);
    }

    const whereClause = conditions.join(' AND ');

    const limit = filters.limit ?? 50;
    const offset = filters.offset ?? 0;

    const countQuery = `
      SELECT COUNT(*)::int AS total
      FROM users u
      WHERE ${whereClause}
    `;
    const countResult = await this.pool.query(countQuery, values);
    const total = countResult.rows[0].total;

    const listQuery = `
      SELECT u.id, u.email, u.password_hash, u.full_name, u.cedula, u.rif,
             u.role_id, r.name AS role_name, u.clinic_config_id,
             u.license_number, u.mpps_registration, u.phone, u.whatsapp,
             u.address, u.time_zone, u.is_active, u.email_verified_at,
             u.created_at, u.updated_at, u.deleted_at
      FROM users u
      INNER JOIN roles r ON u.role_id = r.id
      WHERE ${whereClause}
      ORDER BY u.created_at DESC
      LIMIT $${paramIndex++} OFFSET $${paramIndex++}
    `;
    const listValues = [...values, limit, offset];
    const listResult = await this.pool.query(listQuery, listValues);

    return {
      users: listResult.rows.map((row) => this.mapRowToUser(row)),
      total,
      limit,
      offset,
    };
  }

  async userExists(email: string, excludeId?: string): Promise<boolean> {
    let query: string;
    let values: any[];

    if (excludeId) {
      query = `SELECT id FROM users WHERE email = $1 AND id <> $2 AND deleted_at IS NULL`;
      values = [email, excludeId];
    } else {
      query = `SELECT id FROM users WHERE email = $1 AND deleted_at IS NULL`;
      values = [email];
    }

    const result = await this.pool.query(query, values);
    return result.rows.length > 0;
  }

  async cedulaExists(cedula: string, excludeId?: string): Promise<boolean> {
    let query: string;
    let values: any[];

    if (excludeId) {
      query = `SELECT id FROM users WHERE cedula = $1 AND id <> $2 AND deleted_at IS NULL`;
      values = [cedula, excludeId];
    } else {
      query = `SELECT id FROM users WHERE cedula = $1 AND deleted_at IS NULL`;
      values = [cedula];
    }

    const result = await this.pool.query(query, values);
    return result.rows.length > 0;
  }

  // ============================================================================
  // System Config
  // ============================================================================

  async getSystemConfig(key: string): Promise<SystemConfig | null> {
    const query = `
      SELECT id, key, value, description, updated_at
      FROM system_config
      WHERE key = $1
    `;
    const result = await this.pool.query(query, [key]);
    if (result.rows.length === 0) return null;
    return this.mapRowToSystemConfig(result.rows[0]);
  }

  async setSystemConfig(input: SystemConfigInput): Promise<SystemConfig> {
    const query = `
      INSERT INTO system_config (key, value, description)
      VALUES ($1, $2, $3)
      ON CONFLICT (key)
      DO UPDATE SET value = EXCLUDED.value, description = EXCLUDED.description, updated_at = NOW()
      RETURNING id, key, value, description, updated_at
    `;
    const values = [input.key, input.value, input.description ?? null];
    const result = await this.pool.query(query, values);
    return this.mapRowToSystemConfig(result.rows[0]);
  }

  async listSystemConfigs(): Promise<SystemConfig[]> {
    const query = `
      SELECT id, key, value, description, updated_at
      FROM system_config
      ORDER BY key
    `;
    const result = await this.pool.query(query);
    return result.rows.map((row) => this.mapRowToSystemConfig(row));
  }

  // ============================================================================
  // Audit Logs
  // ============================================================================

  async createAuditLog(
    userId: string | null,
    action: string,
    tableName?: string,
    recordId?: string,
    oldValues?: any,
    newValues?: any,
    ipAddress?: string
  ): Promise<AuditLogEntry> {
    const query = `
      INSERT INTO audit_logs (
        user_id, action, table_name, record_id, old_values, new_values, ip_address
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7)
      RETURNING id, user_id, action, table_name, record_id, old_values,
                new_values, ip_address, created_at
    `;
    const values = [
      userId,
      action,
      tableName ?? null,
      recordId ?? null,
      oldValues ? JSON.stringify(oldValues) : null,
      newValues ? JSON.stringify(newValues) : null,
      ipAddress ?? null,
    ];
    const result = await this.pool.query(query, values);
    return this.mapRowToAuditLog(result.rows[0]);
  }

  async listAuditLogs(filters: AuditLogFilters): Promise<AuditLogListResult> {
    const conditions: string[] = [];
    const values: any[] = [];
    let paramIndex = 1;

    if (filters.user_id) {
      conditions.push(`user_id = $${paramIndex++}`);
      values.push(filters.user_id);
    }
    if (filters.action) {
      conditions.push(`action = $${paramIndex++}`);
      values.push(filters.action);
    }
    if (filters.table_name) {
      conditions.push(`table_name = $${paramIndex++}`);
      values.push(filters.table_name);
    }
    if (filters.date_from) {
      conditions.push(`created_at >= $${paramIndex++}`);
      values.push(
        filters.date_from instanceof Date
          ? filters.date_from.toISOString()
          : filters.date_from
      );
    }
    if (filters.date_to) {
      conditions.push(`created_at <= $${paramIndex++}`);
      values.push(
        filters.date_to instanceof Date
          ? filters.date_to.toISOString()
          : filters.date_to
      );
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    const limit = filters.limit ?? 50;
    const offset = filters.offset ?? 0;

    const countQuery = `
      SELECT COUNT(*)::int AS total
      FROM audit_logs
      ${whereClause}
    `;
    const countResult = await this.pool.query(countQuery, values);
    const total = countResult.rows[0].total;

    const listQuery = `
      SELECT id, user_id, action, table_name, record_id, old_values,
             new_values, ip_address, created_at
      FROM audit_logs
      ${whereClause}
      ORDER BY created_at DESC
      LIMIT $${paramIndex++} OFFSET $${paramIndex++}
    `;
    const listValues = [...values, limit, offset];
    const listResult = await this.pool.query(listQuery, listValues);

    return {
      logs: listResult.rows.map((row) => this.mapRowToAuditLog(row)),
      total,
      limit,
      offset,
    };
  }

  // ============================================================================
  // Stats
  // ============================================================================

  async getAdminStats(): Promise<AdminStats> {
    const statsQueries: Array<Promise<{ count: number }>> = [
      this.pool.query('SELECT COUNT(*)::int AS count FROM users WHERE deleted_at IS NULL'),
      this.pool.query('SELECT COUNT(*)::int AS count FROM patients WHERE deleted_at IS NULL'),
      this.pool.query('SELECT COUNT(*)::int AS count FROM appointments'),
      this.pool.query('SELECT COUNT(*)::int AS count FROM consultations'),
      this.pool.query('SELECT COUNT(*)::int AS count FROM invoices'),
      this.pool.query("SELECT COALESCE(SUM(total)::numeric, 0) AS count FROM invoices WHERE status = 'paid'"),
      this.pool.query(
        "SELECT COUNT(*)::int AS count FROM appointments WHERE appointment_date >= CURRENT_DATE AND appointment_date < CURRENT_DATE + INTERVAL '1 day'"
      ),
      this.pool.query(
        "SELECT COUNT(*)::int AS count FROM invoices WHERE issue_date >= DATE_TRUNC('month', CURRENT_DATE) AND issue_date < DATE_TRUNC('month', CURRENT_DATE) + INTERVAL '1 month'"
      ),
      this.pool.query(
        "SELECT COALESCE(SUM(total)::numeric, 0) AS count FROM invoices WHERE status = 'paid' AND issue_date >= DATE_TRUNC('month', CURRENT_DATE) AND issue_date < DATE_TRUNC('month', CURRENT_DATE) + INTERVAL '1 month'"
      ),
    ];

    const [
      totalUsers,
      totalPatients,
      totalAppointments,
      totalConsultations,
      totalInvoices,
      totalRevenue,
      appointmentsToday,
      invoicesThisMonth,
      revenueThisMonth,
    ] = await Promise.all(statsQueries);

    return {
      total_users: totalUsers.rows[0].count,
      total_patients: totalPatients.rows[0].count,
      total_appointments: totalAppointments.rows[0].count,
      total_consultations: totalConsultations.rows[0].count,
      total_invoices: totalInvoices.rows[0].count,
      total_revenue: parseFloat(totalRevenue.rows[0].count),
      appointments_today: appointmentsToday.rows[0].count,
      invoices_this_month: invoicesThisMonth.rows[0].count,
      revenue_this_month: parseFloat(revenueThisMonth.rows[0].count),
    };
  }

  // ============================================================================
  // Roles & Permissions (Tarea 1.11)
  // ============================================================================

  async listRoles(includeInactive = false): Promise<Role[]> {
    const whereClause = includeInactive ? '' : 'WHERE is_active = TRUE';
    const query = `
      SELECT id, name, description, is_system, is_active, created_at, updated_at
      FROM roles
      ${whereClause}
      ORDER BY is_system DESC, name ASC
    `;
    const result = await this.pool.query(query);
    return result.rows.map((row) => this.mapRowToRole(row));
  }

  async getRoleById(id: string): Promise<RoleWithPermissions | null> {
    const query = `
      SELECT id, name, description, is_system, is_active, created_at, updated_at
      FROM roles
      WHERE id = $1
    `;
    const result = await this.pool.query(query, [id]);
    if (result.rows.length === 0) return null;

    const role = this.mapRowToRole(result.rows[0]);
    const permissions = await this.getRolePermissions(id);
    return { ...role, permissions };
  }

  async roleExists(name: string, excludeId?: string): Promise<boolean> {
    const query = excludeId
      ? `SELECT id FROM roles WHERE LOWER(name) = LOWER($1) AND id <> $2`
      : `SELECT id FROM roles WHERE LOWER(name) = LOWER($1)`;
    const values = excludeId ? [name, excludeId] : [name];
    const result = await this.pool.query(query, values);
    return result.rows.length > 0;
  }

  async createRole(input: CreateRoleInput): Promise<Role> {
    const query = `
      INSERT INTO roles (name, description, is_system, is_active)
      VALUES ($1, $2, FALSE, TRUE)
      RETURNING id, name, description, is_system, is_active, created_at, updated_at
    `;
    const result = await this.pool.query(query, [
      input.name,
      input.description ?? null,
    ]);
    return this.mapRowToRole(result.rows[0]);
  }

  async updateRole(id: string, input: UpdateRoleInput): Promise<Role | null> {
    const fields: string[] = [];
    const values: any[] = [];
    let paramIndex = 1;

    if (input.name !== undefined) {
      fields.push(`name = $${paramIndex++}`);
      values.push(input.name);
    }
    if (input.description !== undefined) {
      fields.push(`description = $${paramIndex++}`);
      values.push(input.description);
    }
    if (input.is_active !== undefined) {
      fields.push(`is_active = $${paramIndex++}`);
      values.push(input.is_active);
    }

    if (fields.length === 0) {
      const existing = await this.getRoleById(id);
      if (!existing) return null;
      const { permissions: _perms, ...role } = existing;
      return role;
    }

    fields.push(`updated_at = NOW()`);
    values.push(id);

    const query = `
      UPDATE roles
      SET ${fields.join(', ')}
      WHERE id = $${paramIndex}
      RETURNING id, name, description, is_system, is_active, created_at, updated_at
    `;
    const result = await this.pool.query(query, values);
    if (result.rows.length === 0) return null;
    return this.mapRowToRole(result.rows[0]);
  }

  async countUsersByRole(roleId: string): Promise<number> {
    const query = `
      SELECT COUNT(*)::int AS total
      FROM users
      WHERE role_id = $1 AND deleted_at IS NULL
    `;
    const result = await this.pool.query(query, [roleId]);
    return result.rows[0].total;
  }

  async deleteRole(id: string): Promise<boolean> {
    const query = `
      DELETE FROM roles
      WHERE id = $1 AND is_system = FALSE
      RETURNING id
    `;
    const result = await this.pool.query(query, [id]);
    return result.rows.length > 0;
  }

  async listPermissions(resource?: string): Promise<Permission[]> {
    const query = resource
      ? `
        SELECT id, name, resource, action, description, created_at
        FROM permissions
        WHERE resource = $1
        ORDER BY resource ASC, action ASC
      `
      : `
        SELECT id, name, resource, action, description, created_at
        FROM permissions
        ORDER BY resource ASC, action ASC
      `;
    const values = resource ? [resource] : [];
    const result = await this.pool.query(query, values);
    return result.rows.map((row) => this.mapRowToPermission(row));
  }

  async findPermissionsByIds(ids: string[]): Promise<Permission[]> {
    if (ids.length === 0) return [];
    const query = `
      SELECT id, name, resource, action, description, created_at
      FROM permissions
      WHERE id = ANY($1::uuid[])
      ORDER BY resource ASC, action ASC
    `;
    const result = await this.pool.query(query, [ids]);
    return result.rows.map((row) => this.mapRowToPermission(row));
  }

  async getRolePermissions(roleId: string): Promise<Permission[]> {
    const query = `
      SELECT p.id, p.name, p.resource, p.action, p.description, p.created_at
      FROM permissions p
      INNER JOIN role_permissions rp ON p.id = rp.permission_id
      WHERE rp.role_id = $1
      ORDER BY p.resource ASC, p.action ASC
    `;
    const result = await this.pool.query(query, [roleId]);
    return result.rows.map((row) => this.mapRowToPermission(row));
  }

  async assignPermissionsToRole(roleId: string, permissionIds: string[]): Promise<Permission[]> {
    if (permissionIds.length > 0) {
      const query = `
        INSERT INTO role_permissions (role_id, permission_id)
        SELECT $1::uuid, perm_id
        FROM UNNEST($2::uuid[]) AS perm_id
        ON CONFLICT (role_id, permission_id) DO NOTHING
      `;
      await this.pool.query(query, [roleId, permissionIds]);
    }
    return this.getRolePermissions(roleId);
  }

  async revokePermissionFromRole(roleId: string, permissionId: string): Promise<boolean> {
    const query = `
      DELETE FROM role_permissions
      WHERE role_id = $1 AND permission_id = $2
      RETURNING id
    `;
    const result = await this.pool.query(query, [roleId, permissionId]);
    return result.rows.length > 0;
  }

  // ============================================================================
  // Private helpers
  // ============================================================================

  private mapRowToUser(row: any): User {
    return {
      id: row.id,
      email: row.email,
      password_hash: row.password_hash,
      full_name: row.full_name,
      cedula: row.cedula,
      rif: row.rif,
      role_id: row.role_id,
      role_name: row.role_name,
      clinic_config_id: row.clinic_config_id,
      license_number: row.license_number,
      mpps_registration: row.mpps_registration,
      phone: row.phone,
      whatsapp: row.whatsapp,
      address: row.address,
      time_zone: row.time_zone,
      is_active: row.is_active,
      email_verified_at: row.email_verified_at ? new Date(row.email_verified_at) : undefined,
      created_at: new Date(row.created_at),
      updated_at: new Date(row.updated_at),
      deleted_at: row.deleted_at ? new Date(row.deleted_at) : undefined,
    };
  }

  private mapRowToSystemConfig(row: any): SystemConfig {
    return {
      id: row.id,
      key: row.key,
      value: row.value,
      description: row.description,
      updated_at: new Date(row.updated_at),
    };
  }

  private mapRowToAuditLog(row: any): AuditLogEntry {
    return {
      id: row.id,
      user_id: row.user_id,
      action: row.action,
      table_name: row.table_name,
      record_id: row.record_id,
      old_values: row.old_values ? (typeof row.old_values === 'string' ? JSON.parse(row.old_values) : row.old_values) : undefined,
      new_values: row.new_values ? (typeof row.new_values === 'string' ? JSON.parse(row.new_values) : row.new_values) : undefined,
      ip_address: row.ip_address,
      created_at: new Date(row.created_at),
    };
  }

  private mapRowToRole(row: any): Role {
    return {
      id: row.id,
      name: row.name,
      description: row.description ?? undefined,
      is_system: Boolean(row.is_system),
      is_active: Boolean(row.is_active),
      created_at: new Date(row.created_at),
      updated_at: new Date(row.updated_at),
    };
  }

  private mapRowToPermission(row: any): Permission {
    return {
      id: row.id,
      name: row.name,
      resource: row.resource,
      action: row.action,
      description: row.description ?? undefined,
      created_at: new Date(row.created_at),
    };
  }
}