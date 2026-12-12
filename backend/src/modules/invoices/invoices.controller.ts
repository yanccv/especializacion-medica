/**
 * Controlador de facturación
 * Medical-System — Consultorio Médico Especializado (Venezuela)
 * 
 * Principio SRP: Solo maneja entrada/salida HTTP. Delega la lógica al servicio.
 */

import { Request, Response } from 'express';
import { InvoiceService } from './invoices.service';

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
 * GET /api/v1/invoices
 * Listar facturas con filtros y paginación
 */
export async function listInvoicesController(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  const invoiceService: InvoiceService = req.app.locals.invoiceService;

  const filters: any = {
    patient_id: req.query.patient_id as string,
    user_id: req.query.user_id as string,
    status: req.query.status as any,
    currency: req.query.currency as any,
    date_from: req.query.date_from as string,
    date_to: req.query.date_to as string,
    limit: req.query.limit ? parseInt(req.query.limit as string, 10) : undefined,
    offset: req.query.offset ? parseInt(req.query.offset as string, 10) : undefined,
  };

  try {
    const result = await invoiceService.listInvoices(filters);
    res.json({
      success: true,
      data: result.invoices,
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
 * GET /api/v1/invoices/:id
 * Obtener factura por ID
 */
export async function getInvoiceByIdController(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  const invoiceService: InvoiceService = req.app.locals.invoiceService;
  const { id } = req.params;

  if (!id) {
    res.status(400).json({ error: 'ID de factura es requerido' });
    return;
  }

  try {
    const result = await invoiceService.getInvoiceById(id);
    if (result.error) {
      res.status(404).json({ error: result.error });
      return;
    }
    res.json({ success: true, data: result.invoice });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
}

/**
 * GET /api/v1/invoices/number/:invoiceNumber
 * Obtener factura por número
 */
export async function getInvoiceByNumberController(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  const invoiceService: InvoiceService = req.app.locals.invoiceService;
  const { invoiceNumber } = req.params;

  if (!invoiceNumber) {
    res.status(400).json({ error: 'Número de factura es requerido' });
    return;
  }

  try {
    const result = await invoiceService.getInvoiceByNumber(invoiceNumber);
    if (result.error) {
      res.status(404).json({ error: result.error });
      return;
    }
    res.json({ success: true, data: result.invoice });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
}

/**
 * POST /api/v1/invoices
 * Crear una nueva factura
 */
export async function createInvoiceController(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  const invoiceService: InvoiceService = req.app.locals.invoiceService;
  const input: any = req.body;

  // Inyectar user_id desde el usuario autenticado
  if (req.user) {
    input.user_id = req.user.id;
  }

  // Inyectar clinicRif desde app.locals (configurado en el inicio)
  const clinicRif = req.app.locals.clinicRif;

  try {
    const result = await invoiceService.createInvoice(
      input,
      req.user!.id,
      clinicRif
    );
    if (result.error) {
      res.status(400).json({ error: result.error });
      return;
    }
    res.status(201).json({ success: true, data: result.invoice });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
}

/**
 * PUT /api/v1/invoices/:id
 * Actualizar una factura existente (solo si está en draft)
 */
export async function updateInvoiceController(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  const invoiceService: InvoiceService = req.app.locals.invoiceService;
  const { id } = req.params;
  const input: any = req.body;

  if (!id) {
    res.status(400).json({ error: 'ID de factura es requerido' });
    return;
  }

  try {
    const result = await invoiceService.updateInvoice(id, input);
    if (result.error) {
      res.status(400).json({ error: result.error });
      return;
    }
    res.json({ success: true, data: result.invoice });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
}

/**
 * POST /api/v1/invoices/:id/annul
 * Anular una factura
 */
export async function annulInvoiceController(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  const invoiceService: InvoiceService = req.app.locals.invoiceService;
  const { id } = req.params;
  const { reason }: { reason?: string } = req.body;

  if (!id) {
    res.status(400).json({ error: 'ID de factura es requerido' });
    return;
  }

  if (!reason) {
    res.status(400).json({ error: 'Motivo de anulación es requerido' });
    return;
  }

  try {
    const result = await invoiceService.annulInvoice(id, reason);
    if (!result.success) {
      res.status(400).json({ error: result.error });
      return;
    }
    res.json({ success: true, message: 'Factura anulada correctamente' });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
}

/**
 * POST /api/v1/invoices/:id/authorize-seniat
 * Autorizar factura ante el SENIAT
 */
export async function authorizeSeniatController(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  const invoiceService: InvoiceService = req.app.locals.invoiceService;
  const { id } = req.params;
  const { authorization_number, control_code, authorized_at }: {
    authorization_number?: string;
    control_code?: string;
    authorized_at?: string;
  } = req.body;

  if (!id) {
    res.status(400).json({ error: 'ID de factura es requerido' });
    return;

  }

  if (!authorization_number || !control_code) {
    res.status(400).json({
      error: 'Número de autorización y código de control son requeridos',
    });
    return;
  }

  try {
    const result = await invoiceService.authorizeWithSeniat(
      id,
      authorization_number,
      control_code,
      authorized_at ? new Date(authorized_at) : new Date()
    );
    if (result.error) {
      res.status(400).json({ error: result.error });
      return;
    }
    res.json({ success: true, data: result.invoice });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
}

/**
 * POST /api/v1/invoices/:id/payment
 * Registrar un pago para una factura
 */
export async function recordPaymentController(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  const invoiceService: InvoiceService = req.app.locals.invoiceService;
  const { id } = req.params;
  const { amount, method, reference }: {
    amount?: number;
    method?: string;
    reference?: string;
  } = req.body;

  if (!id) {
    res.status(400).json({ error: 'ID de factura es requerido' });
    return;
  }

  if (!amount || !method) {
    res.status(400).json({ error: 'Monto y método de pago son requeridos' });
    return;
  }

  try {
    const result = await invoiceService.recordPayment(id, amount, method, reference);
    if (result.error) {
      res.status(400).json({ error: result.error });
      return;
    }
    res.json({ success: true, data: result.invoice });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
}