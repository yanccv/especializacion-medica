/**
 * Controlador de administración del sistema
 * Medical-Vital — Consultorio Médico Especializado (Venezuela)
 * 
 * Principio SRP: Solo maneja entrada/salida HTTP. Delega la lógica al servicio.
 */

import { Request, Response } from 'express';
import { AdminService } from './admin.service';

export interface AuthenticatedRequest extends Request {
  user?: {
    id: string;
    email: string;
    role_id: string;
    role_name: string;
    permissions: string[];
  };
}

/**
 * GET /api/v1/admin/users
 * Listar usuarios con filtros y paginación
 */
export async function listUsersController(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  const adminService: AdminService = req.app.locals.adminService;

  const filters: any = {
    role_id: req.query.role_id as string,
    is_active: req.query.is_active !== undefined ? req.query.is_active === 'true' : undefined,
    clinic_config_id: req.query.clinic_config_id as string,
    search: req.query.search as string,
    limit: req.query.limit ? parseInt(req.query.limit as string, 10) : undefined,
    offset: req.query.offset ? parseInt(req.query.offset as string, 10) : undefined,
  };

  try {
    const result = await adminService.listUsers(filters);
    res.json({
      success: true,
      data: result.users,
      meta: {
        total: result.total,
        limit: result.limit,
        offset: result.offset,
      },
    });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
}

/**
 * POST /api/v1/admin/users
 * Crear un nuevo usuario
 */
export async function createUserController(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  const adminService: AdminService = req.app.locals.adminService;
  const input: any = req.body;

  try {
    const result = await adminService.createUser(input);
    if (result.error) {
      res.status(400).json({ error: result.error });
      return;
    }
    res.status(201).json({ success: true, data: result.user });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
}

/**
 * GET /api/v1/admin/users/:id
 * Obtener usuario por ID
 */
export async function getUserByIdController(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  const adminService: AdminService = req.app.locals.adminService;
  const { id } = req.params;

  if (!id) {
    res.status(400).json({ error: 'ID de usuario es requerido' });
    return;
  }

  try {
    const result = await adminService.getUserById(id);
    if (result.error) {
      res.status(404).json({ error: result.error });
      return;
    }
    res.json({ success: true, data: result.user });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
}

/**
 * PUT /api/v1/admin/users/:id
 * Actualizar usuario
 */
export async function updateUserController(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  const adminService: AdminService = req.app.locals.adminService;
  const { id } = req.params;
  const input: any = req.body;

  if (!id) {
    res.status(400).json({ error: 'ID de usuario es requerido' });
    return;
  }

  try {
    const result = await adminService.updateUser(id, input);
    if (result.error) {
      res.status(400).json({ error: result.error });
      return;
    }
    res.json({ success: true, data: result.user });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
}

/**
 * DELETE /api/v1/admin/users/:id
 * Desactivar usuario
 */
export async function deactivateUserController(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  const adminService: AdminService = req.app.locals.adminService;
  const { id } = req.params;

  if (!id) {
    res.status(400).json({ error: 'ID de usuario es requerido' });
    return;
  }

  try {
    const result = await adminService.deactivateUser(id);
    if (!result.success) {
      res.status(400).json({ error: result.error });
      return;
    }
    res.json({ success: true, message: 'Usuario desactivado correctamente' });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
}

/**
 * GET /api/v1/admin/config
 * Listar configuraciones del sistema
 */
export async function listSystemConfigsController(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  const adminService: AdminService = req.app.locals.adminService;

  try {
    const result = await adminService.listSystemConfigs();
    res.json({ success: true, data: result.configs });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
}

/**
 * POST /api/v1/admin/config
 * Establecer configuración del sistema
 */
export async function setSystemConfigController(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  const adminService: AdminService = req.app.locals.adminService;
  const input: any = req.body;

  try {
    const result = await adminService.setSystemConfig(input);
    if (result.error) {
      res.status(400).json({ error: result.error });
      return;
    }
    res.json({ success: true, data: result.config });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
}

/**
 * GET /api/v1/admin/audit-logs
 * Listar logs de auditoría
 */
export async function listAuditLogsController(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  const adminService: AdminService = req.app.locals.adminService;

  const filters: any = {
    user_id: req.query.user_id as string,
    action: req.query.action as string,
    table_name: req.query.table_name as string,
    date_from: req.query.date_from as string,
    date_to: req.query.date_to as string,
    limit: req.query.limit ? parseInt(req.query.limit as string, 10) : undefined,
    offset: req.query.offset ? parseInt(req.query.offset as string, 10) : undefined,
  };

  try {
    const result = await adminService.listAuditLogs(filters);
    res.json({
      success: true,
      data: result.logs,
      meta: {
        total: result.total,
        limit: result.limit,
        offset: result.offset,
      },
    });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
}

/**
 * GET /api/v1/admin/stats
 * Obtener estadísticas administrativas
 */
export async function getAdminStatsController(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  const adminService: AdminService = req.app.locals.adminService;

  try {
    const result = await adminService.getAdminStats();
    if (result.error) {
      res.status(500).json({ error: result.error });
      return;
    }
    res.json({ success: true, data: result.stats });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
}