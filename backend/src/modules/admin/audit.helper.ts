/**
 * Helper de auditoría
 * Medical-System — Consultorio Médico Especializado (Venezuela)
 *
 * Registra eventos sensibles sin romper la operación principal si la
 * auditoría falla (fail-safe).
 */

import { Request } from 'express';

export interface AuditEvent {
  action: string;
  tableName?: string;
  recordId?: string;
  oldValues?: any;
  newValues?: any;
}

export async function recordAudit(req: Request, event: AuditEvent): Promise<void> {
  const adminService = (req.app?.locals as any)?.adminService;
  if (!adminService || typeof adminService.createAuditLog !== 'function') {
    return;
  }

  const userId = ((req as any).user?.id as string | undefined) ?? null;
  const ip = req.ip || req.socket?.remoteAddress;

  try {
    await adminService.createAuditLog(
      userId,
      event.action,
      event.tableName,
      event.recordId,
      event.oldValues,
      event.newValues,
      ip
    );
  } catch {
    // La auditoría no debe impedir la operación de negocio.
  }
}
