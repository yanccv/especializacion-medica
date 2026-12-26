/**
 * Rutas de facturación
 * Medical-System — Consultorio Médico Especializado (Venezuela)
 * 
 * Principio SRP: Solo define rutas y vincula middlewares/controladores.
 */

import { Router } from 'express';
import {
  listInvoicesController,
  getInvoiceByIdController,
  getInvoiceByNumberController,
  getInvoicePdfController,
  getInvoiceQrController,
  getInvoiceXmlController,
  getInvoiceSignedXmlController,
  createInvoiceController,
  updateInvoiceController,
  annulInvoiceController,
  authorizeSeniatController,
  sendInvoiceToSeniatController,
  recordPaymentController,
  getInvoicePaymentsController,
} from './invoices.controller';
import {
  getCollectionReportController,
  exportCollectionReportCsvController,
} from '../reports/reports.controller';
import { getInvoiceSeniatLogsController } from './seniat-traceability.controller';
import {
  authenticateMiddleware,
  authorizeMiddleware,
  authorizeAnyMiddleware,
} from '../auth/auth.controller';

const router = Router();

/**
 * @route   GET /api/v1/invoices
 * @desc    Listar facturas con filtros y paginación
 * @access  Privado (requiere autenticación)
 */
router.get(
  '/',
  authenticateMiddleware,
  authorizeAnyMiddleware(['invoices:read', 'users:read']),
  listInvoicesController
);

/**
 * @route   GET /api/v1/invoices/reports
 * @desc    Reporte de recaudación (filtros: date_from, date_to, currency, method, group_by)
 * @access  Privado (requiere reports:read)
 */
router.get(
  '/reports',
  authenticateMiddleware,
  authorizeMiddleware('reports:read'),
  getCollectionReportController
);

/**
 * @route   GET /api/v1/invoices/reports/export
 * @desc    Exportar reporte de recaudación a CSV
 * @access  Privado (requiere reports:export)
 */
router.get(
  '/reports/export',
  authenticateMiddleware,
  authorizeMiddleware('reports:export'),
  exportCollectionReportCsvController
);

/**
 * @route   GET /api/v1/invoices/:id
 * @desc    Obtener factura por ID
 * @access  Privado (requiere autenticación)
 */
router.get(
  '/:id',
  authenticateMiddleware,
  authorizeAnyMiddleware(['invoices:read', 'users:read']),
  getInvoiceByIdController
);

/**
 * @route   GET /api/v1/invoices/:id/pdf
 * @desc    Descargar el PDF de una factura
 * @access  Privado (requiere autenticación)
 */
router.get(
  '/:id/pdf',
  authenticateMiddleware,
  authorizeAnyMiddleware(['invoices:read', 'users:read']),
  getInvoicePdfController
);

/**
 * @route   GET /api/v1/invoices/:id/seniat-logs
 * @desc    Historial de intentos de autorización SENIAT de una factura
 * @access  Privado (requiere invoices:read)
 */
router.get(
  '/:id/seniat-logs',
  authenticateMiddleware,
  authorizeAnyMiddleware(['invoices:read', 'users:read']),
  getInvoiceSeniatLogsController
);

/**
 * @route   GET /api/v1/invoices/:id/qr
 * @desc    Obtener el PNG del QR de verificación SENIAT
 * @access  Privado (requiere autenticación)
 */
router.get(
  '/:id/qr',
  authenticateMiddleware,
  authorizeAnyMiddleware(['invoices:read', 'users:read']),
  getInvoiceQrController
);

/**
 * @route   GET /api/v1/invoices/:id/xml
 * @desc    Generar el XML de factura electrónica (referencial SENIAT)
 * @access  Privado (requiere autenticación)
 */
router.get(
  '/:id/xml',
  authenticateMiddleware,
  authorizeAnyMiddleware(['invoices:read', 'users:read']),
  getInvoiceXmlController
);

/**
 * @route   GET /api/v1/invoices/:id/xml-signed
 * @desc    Generar y firmar digitalmente el XML con el certificado del consultorio
 * @access  Privado (requiere autenticación)
 */
router.get(
  '/:id/xml-signed',
  authenticateMiddleware,
  authorizeAnyMiddleware(['invoices:read', 'users:read']),
  getInvoiceSignedXmlController
);

/**
 * @route   GET /api/v1/invoices/number/:invoiceNumber
 * @desc    Obtener factura por número
 * @access  Privado (requiere autenticación)
 */
router.get(
  '/number/:invoiceNumber',
  authenticateMiddleware,
  authorizeAnyMiddleware(['invoices:read', 'users:read']),
  getInvoiceByNumberController
);

/**
 * @route   POST /api/v1/invoices
 * @desc    Crear una nueva factura
 * @access  Privado (requiere invoices:write o users:write)
 */
router.post(
  '/',
  authenticateMiddleware,
  authorizeAnyMiddleware(['invoices:write', 'users:write']),
  createInvoiceController
);

/**
 * @route   PUT /api/v1/invoices/:id
 * @desc    Actualizar una factura existente (solo si está en draft)
 * @access  Privado (requiere invoices:write o users:write)
 */
router.put(
  '/:id',
  authenticateMiddleware,
  authorizeAnyMiddleware(['invoices:write', 'users:write']),
  updateInvoiceController
);

/**
 * @route   POST /api/v1/invoices/:id/annul
 * @desc    Anular una factura
 * @access  Privado (requiere invoices:write o users:write)
 */
router.post(
  '/:id/annul',
  authenticateMiddleware,
  authorizeAnyMiddleware(['invoices:write', 'users:write']),
  annulInvoiceController
);

/**
 * @route   POST /api/v1/invoices/:id/send-seniat
 * @desc    Enviar factura firmada al web service del SENIAT y registrar autorización
 * @access  Privado (requiere invoices:send_seniat)
 */
router.post(
  '/:id/send-seniat',
  authenticateMiddleware,
  authorizeMiddleware('invoices:send'),
  sendInvoiceToSeniatController
);

/**
 * @route   POST /api/v1/invoices/:id/authorize-seniat
 * @desc    Autorizar factura ante el SENIAT
 * @access  Privado (requiere invoices:send_seniat)
 */
router.post(
  '/:id/authorize-seniat',
  authenticateMiddleware,
  authorizeMiddleware('invoices:send'),
  authorizeSeniatController
);

/**
 * @route   GET /api/v1/invoices/:id/payments
 * @desc    Historial de pagos de una factura
 * @access  Privado (requiere autenticación)
 */
router.get(
  '/:id/payments',
  authenticateMiddleware,
  authorizeAnyMiddleware(['invoices:read', 'users:read']),
  getInvoicePaymentsController
);

/**
 * @route   POST /api/v1/invoices/:id/payment (alias: /:id/payments)
 * @desc    Registrar un pago (parcial o total) para una factura
 * @access  Privado (requiere invoices:write o users:write)
 */
router.post(
  '/:id/payment',
  authenticateMiddleware,
  authorizeAnyMiddleware(['invoices:write', 'users:write']),
  recordPaymentController
);

router.post(
  '/:id/payments',
  authenticateMiddleware,
  authorizeAnyMiddleware(['invoices:write', 'users:write']),
  recordPaymentController
);

export default router;