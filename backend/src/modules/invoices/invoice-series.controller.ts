import { Request, Response } from 'express';
import { InvoiceSeriesService } from './invoice-series.service';
import { recordAudit } from '../admin/audit.helper';

export interface AuthenticatedRequest extends Request {
  user?: { id: string; clinic_config_id?: string };
}

export async function listInvoiceSeriesController(req: AuthenticatedRequest, res: Response): Promise<void> {
  const service: InvoiceSeriesService = req.app.locals.invoiceSeriesService;
  try {
    const clinicConfigId = (req.query.clinic_config_id as string) || req.user?.clinic_config_id;
    const result = await service.list(clinicConfigId);
    res.json({ success: true, data: result });
  } catch (error: any) {
    res.status(400).json({ error: error.message });
  }
}

export async function createInvoiceSeriesController(req: AuthenticatedRequest, res: Response): Promise<void> {
  const service: InvoiceSeriesService = req.app.locals.invoiceSeriesService;
  try {
    const result = await service.create({ ...req.body, clinic_config_id: req.body?.clinic_config_id ?? req.user?.clinic_config_id ?? null });
    if (result.error) { res.status(400).json({ error: result.error }); return; }
    await recordAudit(req, { action: 'CREATE', tableName: 'invoice_series', recordId: result.series?.id, newValues: { series_code: result.series?.series_code } });
    res.status(201).json({ success: true, data: result.series });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
}

export async function updateInvoiceSeriesController(req: AuthenticatedRequest, res: Response): Promise<void> {
  const service: InvoiceSeriesService = req.app.locals.invoiceSeriesService;
  try {
    const result = await service.update(req.params.id, req.body || {});
    if (result.error) { res.status(400).json({ error: result.error }); return; }
    await recordAudit(req, { action: 'UPDATE', tableName: 'invoice_series', recordId: result.series?.id, newValues: req.body });
    res.json({ success: true, data: result.series });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
}
