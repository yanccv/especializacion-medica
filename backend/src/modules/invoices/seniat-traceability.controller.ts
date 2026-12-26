/**
 * Controladores de trazabilidad de autorizaciones SENIAT (Task 4.9)
 * Medical-System — Consultorio Médico Especializado (Venezuela)
 *
 * Principio SRP: solo maneja entrada/salida HTTP.
 */

import { Response } from 'express';
import { AuthenticatedRequest } from '../auth/auth.controller';
import { SeniatTraceabilityService } from './seniat-traceability.service';
import type { TraceabilityFiltersInput } from './seniat-traceability';

function getService(req: AuthenticatedRequest): SeniatTraceabilityService {
  return req.app.locals.seniatTraceabilityService;
}

/** GET /api/v1/invoices/:id/seniat-logs */
export async function getInvoiceSeniatLogsController(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  try {
    const includeXml = req.query.include_xml === 'true';
    const result = await getService(req).getInvoiceLogs(req.params.id, includeXml);
    if (result.error) {
      res.status(400).json({ error: result.error });
      return;
    }
    res.status(200).json({ success: true, data: result.logs });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
}

/** GET /api/v1/admin/seniat-logs */
export async function getSeniatLogsController(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  const query = req.query as Record<string, string>;
  const filters: TraceabilityFiltersInput = {
    status: query.status,
    invoice_id: query.invoice_id,
    invoice_number: query.invoice_number,
    date_from: query.date_from,
    date_to: query.date_to,
    limit: query.limit,
    offset: query.offset,
  };
  try {
    const result = await getService(req).getLogs(filters);
    if (result.error) {
      res.status(400).json({ error: result.error });
      return;
    }
    res.status(200).json({
      success: true,
      data: result.logs,
      meta: {
        total: result.total,
        limit: result.limit,
        offset: result.offset,
        summary: result.summary,
      },
    });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
}

/** GET /api/v1/admin/seniat-logs/:id */
export async function getSeniatLogByIdController(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  try {
    const result = await getService(req).getLogById(req.params.id);
    if (result.error) {
      res.status(result.error.includes('no encontrado') ? 404 : 400).json({ error: result.error });
      return;
    }
    res.status(200).json({ success: true, data: result.log });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
}
