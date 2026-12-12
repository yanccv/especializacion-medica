/**
 * Pruebas unitarias de Gestión de Roles y Permisos (Tarea 1.11) — TDD
 * Medical-System — Consultorio Médico Especializado (Venezuela)
 */

import { Response } from 'express';
import { AdminService } from './admin.service';
import { IAdminRepository } from './admin.repository.interface';
import {
  Role,
  RoleWithPermissions,
  Permission,
  CreateRoleInput,
  UpdateRoleInput,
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
} from './admin.types';
import {
  listRolesController,
  createRoleController,
  getRoleByIdController,
  updateRoleController,
  deleteRoleController,
  listPermissionsController,
  getRolePermissionsController,
  assignPermissionsController,
  revokePermissionController,
  AuthenticatedRequest,
} from './admin.controller';
import { authorizeMiddleware, authorizeAnyMiddleware } from '../auth/auth.controller';

/**
 * Repositorio en memoria para probar el comportamiento real de AdminService
 * siguiendo el principio DIP (implementa IAdminRepository).
 */
class InMemoryAdminRepository implements IAdminRepository {
  public roles: Role[] = [
    {
      id: 'role-admin',
      name: 'administrador',
      description: 'Administrador del sistema',
      is_system: true,
      is_active: true,
      created_at: new Date('2026-12-09T00:00:00Z'),
      updated_at: new Date('2026-12-09T00:00:00Z'),
    },
    {
      id: 'role-medico',
      name: 'medico_titular',
      description: 'Médico titular',
      is_system: true,
      is_active: true,
      created_at: new Date('2026-12-09T00:00:00Z'),
      updated_at: new Date('2026-12-09T00:00:00Z'),
    },
  ];

  public permissions: Permission[] = [
    {
      id: 'perm-1',
      name: 'patients:read',
      resource: 'patients',
      action: 'read',
      description: 'Ver pacientes',
      created_at: new Date('2026-12-09T00:00:00Z'),
    },
    {
      id: 'perm-2',
      name: 'patients:write',
      resource: 'patients',
      action: 'write',
      description: 'Crear y editar pacientes',
      created_at: new Date('2026-12-09T00:00:00Z'),
    },
    {
      id: 'perm-3',
      name: 'roles:read',
      resource: 'roles',
      action: 'read',
      description: 'Ver roles',
      created_at: new Date('2026-12-09T00:00:00Z'),
    },
  ];

  public rolePermissions: Array<{ role_id: string; permission_id: string }> = [
    { role_id: 'role-admin', permission_id: 'perm-1' },
    { role_id: 'role-admin', permission_id: 'perm-3' },
  ];

  public usersByRole: Record<string, number> = {
    'role-admin': 1,
  };

  private roleSeq = 1;

  // --- Users/Config/Audit/Stats stubs requeridos por IAdminRepository ---
  async createUser(_input: CreateUserInput): Promise<User> { throw new Error('Not used'); }
  async getUserById(_id: string): Promise<User | null> { return null; }
  async getUserByEmail(_email: string): Promise<User | null> { return null; }
  async updateUser(_id: string, _input: UpdateUserInput): Promise<User | null> { return null; }
  async deactivateUser(_id: string): Promise<boolean> { return false; }
  async listUsers(_filters: UserFilters): Promise<UserListResult> {
    return { users: [], total: 0, limit: 50, offset: 0 };
  }
  async userExists(_email: string, _excludeId?: string): Promise<boolean> { return false; }
  async cedulaExists(_cedula: string, _excludeId?: string): Promise<boolean> { return false; }
  async getSystemConfig(_key: string): Promise<SystemConfig | null> { return null; }
  async setSystemConfig(_input: SystemConfigInput): Promise<SystemConfig> { throw new Error('Not used'); }
  async listSystemConfigs(): Promise<SystemConfig[]> { return []; }
  async createAuditLog(): Promise<AuditLogEntry> { throw new Error('Not used'); }
  async listAuditLogs(_filters: AuditLogFilters): Promise<AuditLogListResult> {
    return { logs: [], total: 0, limit: 50, offset: 0 };
  }
  async getAdminStats(): Promise<AdminStats> { throw new Error('Not used'); }

  // --- Roles & Permissions ---
  async listRoles(includeInactive = false): Promise<Role[]> {
    return this.roles.filter((r) => includeInactive || r.is_active);
  }

  async getRoleById(id: string): Promise<RoleWithPermissions | null> {
    const role = this.roles.find((r) => r.id === id);
    if (!role) return null;
    const permissions = await this.getRolePermissions(id);
    return { ...role, permissions };
  }

  async roleExists(name: string, excludeId?: string): Promise<boolean> {
    return this.roles.some(
      (r) => r.name.toLowerCase() === name.toLowerCase() && r.id !== excludeId
    );
  }

  async createRole(input: CreateRoleInput): Promise<Role> {
    const newRole: Role = {
      id: `role-custom-${this.roleSeq++}`,
      name: input.name,
      description: input.description,
      is_system: false,
      is_active: true,
      created_at: new Date(),
      updated_at: new Date(),
    };
    this.roles.push(newRole);
    return newRole;
  }

  async updateRole(id: string, input: UpdateRoleInput): Promise<Role | null> {
    const role = this.roles.find((r) => r.id === id);
    if (!role) return null;
    if (input.name !== undefined) role.name = input.name;
    if (input.description !== undefined) role.description = input.description;
    if (input.is_active !== undefined) role.is_active = input.is_active;
    role.updated_at = new Date();
    return role;
  }

  async countUsersByRole(roleId: string): Promise<number> {
    return this.usersByRole[roleId] ?? 0;
  }

  async deleteRole(id: string): Promise<boolean> {
    const idx = this.roles.findIndex((r) => r.id === id && !r.is_system);
    if (idx === -1) return false;
    this.roles.splice(idx, 1);
    this.rolePermissions = this.rolePermissions.filter((rp) => rp.role_id !== id);
    return true;
  }

  async listPermissions(resource?: string): Promise<Permission[]> {
    if (resource) {
      return this.permissions.filter((p) => p.resource === resource);
    }
    return [...this.permissions];
  }

  async findPermissionsByIds(ids: string[]): Promise<Permission[]> {
    return this.permissions.filter((p) => ids.includes(p.id));
  }

  async getRolePermissions(roleId: string): Promise<Permission[]> {
    const permIds = this.rolePermissions
      .filter((rp) => rp.role_id === roleId)
      .map((rp) => rp.permission_id);
    return this.permissions.filter((p) => permIds.includes(p.id));
  }

  async assignPermissionsToRole(roleId: string, permissionIds: string[]): Promise<Permission[]> {
    for (const permissionId of permissionIds) {
      const exists = this.rolePermissions.some(
        (rp) => rp.role_id === roleId && rp.permission_id === permissionId
      );
      if (!exists) {
        this.rolePermissions.push({ role_id: roleId, permission_id: permissionId });
      }
    }
    return this.getRolePermissions(roleId);
  }

  async revokePermissionFromRole(roleId: string, permissionId: string): Promise<boolean> {
    const idx = this.rolePermissions.findIndex(
      (rp) => rp.role_id === roleId && rp.permission_id === permissionId
    );
    if (idx === -1) return false;
    this.rolePermissions.splice(idx, 1);
    return true;
  }
}

function createMockResponse(): Response & { statusCode: number; body: any } {
  const res: any = {
    statusCode: 200,
    body: null,
    status(code: number) {
      this.statusCode = code;
      return this;
    },
    json(payload: any) {
      this.body = payload;
      return this;
    },
  };
  return res;
}

describe('AdminService — Gestión de Roles y Permisos (Tarea 1.11)', () => {
  let repo: InMemoryAdminRepository;
  let service: AdminService;

  beforeEach(() => {
    repo = new InMemoryAdminRepository();
    service = new AdminService(repo);
  });

  describe('CRUD de Roles', () => {
    it('debería listar los roles activos del sistema', async () => {
      const result = await service.listRoles();
      expect(result.error).toBeUndefined();
      expect(result.roles).toHaveLength(2);
      expect(result.roles.map((r) => r.name)).toEqual(['administrador', 'medico_titular']);
    });

    it('debería crear un rol personalizado con is_system=false', async () => {
      const result = await service.createRole({
        name: 'medico_junior',
        description: 'Médico residente con permisos limitados',
      });

      expect(result.error).toBeUndefined();
      expect(result.role).not.toBeNull();
      expect(result.role?.name).toBe('medico_junior');
      expect(result.role?.is_system).toBe(false);
    });

    it('debería crear un rol personalizado y asignarle permisos iniciales si se indican', async () => {
      const result = await service.createRole({
        name: 'enfermero',
        description: 'Personal de enfermería',
        permission_ids: ['perm-1', 'perm-2'],
      });

      expect(result.error).toBeUndefined();
      expect(result.role).not.toBeNull();

      const detail = await service.getRoleById(result.role!.id);
      expect(detail.role?.permissions.map((p) => p.name)).toEqual([
        'patients:read',
        'patients:write',
      ]);
    });

    it('debería rechazar crear un rol con nombre vacío o duplicado', async () => {
      const emptyResult = await service.createRole({ name: '   ' });
      expect(emptyResult.role).toBeNull();
      expect(emptyResult.error).toBeDefined();

      const dupResult = await service.createRole({ name: 'ADMINISTRADOR' });
      expect(dupResult.role).toBeNull();
      expect(dupResult.error).toContain('Ya existe un rol');
    });

    it('debería rechazar crear un rol si algún permission_id inicial no existe', async () => {
      const result = await service.createRole({
        name: 'recepcionista',
        permission_ids: ['perm-inexistente'],
      });

      expect(result.role).toBeNull();
      expect(result.error).toContain('permisos');
      expect(await repo.roleExists('recepcionista')).toBe(false);
    });

    it('debería obtener el detalle de un rol con sus permisos y fallar si no existe', async () => {
      const ok = await service.getRoleById('role-admin');
      expect(ok.role?.name).toBe('administrador');
      expect(ok.role?.permissions).toHaveLength(2);

      const missing = await service.getRoleById('no-existe');
      expect(missing.role).toBeNull();
      expect(missing.error).toBe('Rol no encontrado');
    });

    it('debería actualizar nombre y descripción de un rol personalizado', async () => {
      const created = await service.createRole({
        name: 'auxiliar',
        description: 'Inicial',
      });

      const updated = await service.updateRole(created.role!.id, {
        name: 'auxiliar_clinico',
        description: 'Actualizado',
      });

      expect(updated.error).toBeUndefined();
      expect(updated.role?.name).toBe('auxiliar_clinico');
      expect(updated.role?.description).toBe('Actualizado');
    });

    it('no debería permitir renombrar ni desactivar un rol del sistema', async () => {
      const renameRes = await service.updateRole('role-admin', { name: 'superadmin' });
      expect(renameRes.role).toBeNull();
      expect(renameRes.error).toContain('sistema');

      const disableRes = await service.updateRole('role-admin', { is_active: false });
      expect(disableRes.role).toBeNull();
      expect(disableRes.error).toContain('sistema');
    });

    it('debería eliminar un rol personalizado sin usuarios asignados', async () => {
      const created = await service.createRole({ name: 'temporal' });
      const deleted = await service.deleteRole(created.role!.id);

      expect(deleted.success).toBe(true);
      const check = await service.getRoleById(created.role!.id);
      expect(check.role).toBeNull();
    });

    it('no debería eliminar un rol del sistema ni un rol con usuarios asignados', async () => {
      const sysRes = await service.deleteRole('role-admin');
      expect(sysRes.success).toBe(false);
      expect(sysRes.error).toContain('sistema');

      const custom = await service.createRole({ name: 'con_usuarios' });
      repo.usersByRole[custom.role!.id] = 2;

      const inUseRes = await service.deleteRole(custom.role!.id);
      expect(inUseRes.success).toBe(false);
      expect(inUseRes.error).toContain('usuarios asignados');
    });
  });

  describe('Gestión de Permisos y Asignación a Roles', () => {
    it('debería listar todos los permisos y filtrar por recurso', async () => {
      const all = await service.listPermissions();
      expect(all.permissions).toHaveLength(3);

      const onlyPatients = await service.listPermissions('patients');
      expect(onlyPatients.permissions).toHaveLength(2);
    });

    it('debería listar los permisos de un rol existente', async () => {
      const result = await service.getRolePermissions('role-admin');
      expect(result.error).toBeUndefined();
      expect(result.permissions).toHaveLength(2);
    });

    it('debería asignar uno o más permisos a un rol de forma idempotente', async () => {
      const created = await service.createRole({ name: 'auditor_externo' });
      const roleId = created.role!.id;

      const assignRes = await service.assignPermissionsToRole(roleId, ['perm-1', 'perm-3', 'perm-1']);
      expect(assignRes.error).toBeUndefined();
      expect(assignRes.permissions).toHaveLength(2);
    });

    it('debería rechazar asignación si la lista está vacía o algún permiso no existe', async () => {
      const empty = await service.assignPermissionsToRole('role-medico', []);
      expect(empty.error).toBeDefined();

      const invalid = await service.assignPermissionsToRole('role-medico', ['perm-inexistente']);
      expect(invalid.error).toContain('permisos');
    });

    it('debería revocar un permiso asignado a un rol', async () => {
      const revokeRes = await service.revokePermissionFromRole('role-admin', 'perm-1');
      expect(revokeRes.success).toBe(true);

      const remaining = await service.getRolePermissions('role-admin');
      expect(remaining.permissions.map((p) => p.id)).toEqual(['perm-3']);

      const missing = await service.revokePermissionFromRole('role-admin', 'perm-1');
      expect(missing.success).toBe(false);
    });
  });
});

describe('Controllers & Autorización de Roles/Permisos (Tarea 1.11)', () => {
  let service: AdminService;

  beforeEach(() => {
    service = new AdminService(new InMemoryAdminRepository());
  });

  it('el middleware debería denegar acceso (403) a usuarios sin permiso roles:write o roles:read', () => {
    const req = {
      user: {
        id: 'u-1',
        email: 'asistente@medical-system.ve',
        role_id: 'r-asist',
        role_name: 'asistente',
        permissions: ['patients:read'],
      },
    } as AuthenticatedRequest;
    const res = createMockResponse();
    const next = jest.fn();

    authorizeMiddleware('roles:read')(req, res, next);
    expect(res.statusCode).toBe(403);
    expect(next).not.toHaveBeenCalled();

    const res2 = createMockResponse();
    authorizeAnyMiddleware(['roles:write', 'permissions:write'])(req, res2, next);
    expect(res2.statusCode).toBe(403);
    expect(next).not.toHaveBeenCalled();
  });

  it('el flujo completo de controladores debería crear, consultar, actualizar, asignar/revocar permisos y eliminar un rol', async () => {
    const makeReq = (overrides: Partial<AuthenticatedRequest> = {}): AuthenticatedRequest =>
      ({
        app: { locals: { adminService: service } },
        params: {},
        query: {},
        body: {},
        ...overrides,
      } as unknown as AuthenticatedRequest);

    // POST /admin/roles
    const createRes = createMockResponse();
    await createRoleController(
      makeReq({ body: { name: 'coordinador', description: 'Coordinador clínico' } }),
      createRes
    );
    expect(createRes.statusCode).toBe(201);
    const createdRoleId = createRes.body.data.id;

    // GET /admin/roles
    const listRes = createMockResponse();
    await listRolesController(makeReq(), listRes);
    expect(listRes.statusCode).toBe(200);
    expect(listRes.body.data.some((r: Role) => r.id === createdRoleId)).toBe(true);

    // PUT /admin/roles/:id
    const updateRes = createMockResponse();
    await updateRoleController(
      makeReq({ params: { id: createdRoleId }, body: { description: 'Coordinador general' } }),
      updateRes
    );
    expect(updateRes.statusCode).toBe(200);
    expect(updateRes.body.data.description).toBe('Coordinador general');

    // GET /admin/permissions
    const permsRes = createMockResponse();
    await listPermissionsController(makeReq(), permsRes);
    expect(permsRes.statusCode).toBe(200);
    expect(permsRes.body.data).toHaveLength(3);

    // POST /admin/roles/:id/permissions
    const assignRes = createMockResponse();
    await assignPermissionsController(
      makeReq({ params: { id: createdRoleId }, body: { permission_ids: ['perm-1', 'perm-2'] } }),
      assignRes
    );
    expect(assignRes.statusCode).toBe(200);
    expect(assignRes.body.data).toHaveLength(2);

    // GET /admin/roles/:id/permissions
    const rolePermsRes = createMockResponse();
    await getRolePermissionsController(makeReq({ params: { id: createdRoleId } }), rolePermsRes);
    expect(rolePermsRes.statusCode).toBe(200);
    expect(rolePermsRes.body.data).toHaveLength(2);

    // GET /admin/roles/:id
    const detailRes = createMockResponse();
    await getRoleByIdController(makeReq({ params: { id: createdRoleId } }), detailRes);
    expect(detailRes.statusCode).toBe(200);
    expect(detailRes.body.data.permissions).toHaveLength(2);

    // DELETE /admin/roles/:id/permissions/:permission_id
    const revokeRes = createMockResponse();
    await revokePermissionController(
      makeReq({ params: { id: createdRoleId, permission_id: 'perm-1' } }),
      revokeRes
    );
    expect(revokeRes.statusCode).toBe(200);

    // DELETE /admin/roles/:id
    const deleteRes = createMockResponse();
    await deleteRoleController(makeReq({ params: { id: createdRoleId } }), deleteRes);
    expect(deleteRes.statusCode).toBe(200);
  });
});
