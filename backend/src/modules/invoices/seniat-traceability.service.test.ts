/**
 * Pruebas TDD del servicio y controladores de trazabilidad SENIAT (Task 4.9)
 */

import {
  getInvoiceSeniatLogsController,
  getSeniatLogByIdController,
  getSeniatLogsController,
} from './seniat-traceability.controller';
import { SeniatTraceabilityService } from './seniat-traceability.service';

const logRow = {
  id: '550e8400-e29b-41d4-a716-446655440000',
  invoice_id: '1b48a9a0-f24c-4b07-aee2-0c9a0d1705ee',
  invoice_number: 'A-00000001',
  request_xml: '<FacturaElectronica/>',
  response_xml: '<Respuesta/>',
  status_code: 200,
  response_status: 'accepted',
  authorization_number: 'AUT-01',
  control_code: 'CTRL-01',
  error_message: null,
  requested_at: new Date('2026-12-24T10:00:00.000Z'),
  authorized_at: new Date('2026-12-24T10:00:01.000Z'),
};

function buildService() {
  const repo: any = {
    findByInvoiceId: jest.fn().mockImplementation((_id: string, includeXml = false) =>
      Promise.resolve([includeXml ? logRow : (({ request_xml, response_xml, ...rest }) => rest)(logRow)])
    ),
    findByFilters: jest.fn().mockResolvedValue({ logs: [logRow], total: 1 }),
    findById: jest.fn().mockResolvedValue(logRow),
    getStatusSummary: jest.fn().mockResolvedValue([
      { response_status: 'accepted', count: 2 },
      { response_status: 'rejected', count: 1 },
      { response_status: 'error', count: 1 },
    ]),
  };
  return { service: new SeniatTraceabilityService(repo), repo };
}

describe('SeniatTraceabilityService', () => {
  it('devuelve los intentos de una factura sin XML por defecto', async () => {
    const { service, repo } = buildService();
    const result = await service.getInvoiceLogs(logRow.invoice_id);
    expect(repo.findByInvoiceId).toHaveBeenCalledWith(logRow.invoice_id, false);
    expect(result.error).toBeUndefined();
    expect(result.logs).toHaveLength(1);
    expect(result.logs?.[0]).not.toHaveProperty('request_xml');
    expect(result.logs?.[0].authorization_number).toBe('AUT-01');
  });

  it('incluye XML cuando se solicita explícitamente', async () => {
    const { service } = buildService();
    const result = await service.getInvoiceLogs(logRow.invoice_id, true);
    expect(result.logs?.[0].request_xml).toBe('<FacturaElectronica/>');
  });

  it('consulta trazabilidad global con resumen de estados y paginación', async () => {
    const { service, repo } = buildService();
    const result = await service.getLogs({ status: 'accepted', limit: '10' });
    expect(repo.findByFilters).toHaveBeenCalledWith(expect.objectContaining({
      status: 'accepted',
      limit: 10,
      offset: 0,
    }));
    expect(result.summary).toEqual({ total: 4, accepted: 2, rejected: 1, error: 1, success_rate: 50 });
  });

  it('devuelve detalle completo de un intento', async () => {
    const { service, repo } = buildService();
    const result = await service.getLogById(logRow.id);
    expect(repo.findById).toHaveBeenCalledWith(logRow.id);
    expect(result.log?.response_xml).toBe('<Respuesta/>');
  });

  it('rechaza filtros inválidos sin consultar la BD', async () => {
    const { service, repo } = buildService();
    const result = await service.getLogs({ status: 'invalido' });
    expect(result.error).toMatch(/estado/i);
    expect(repo.findByFilters).not.toHaveBeenCalled();
  });

  it('rechaza IDs inválidos', async () => {
    const { service, repo } = buildService();
    const result = await service.getLogById('no-uuid');
    expect(result.error).toMatch(/inválido/i);
    expect(repo.findById).not.toHaveBeenCalled();
  });
});

describe('seniat traceability controllers', () => {
  function makeRes() {
    return { status: jest.fn().mockReturnThis(), json: jest.fn() } as any;
  }

  it('responde 200 con los logs de una factura', async () => {
    const req: any = {
      params: { id: logRow.invoice_id },
      query: {},
      app: { locals: { seniatTraceabilityService: { getInvoiceLogs: jest.fn().mockResolvedValue({ logs: [logRow] }) } } },
    };
    const res = makeRes();
    await getInvoiceSeniatLogsController(req, res);
    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith({ success: true, data: [logRow] });
  });

  it('responde 400 ante errores de validación', async () => {
    const req: any = {
      params: { id: logRow.invoice_id },
      query: { status: 'bad' },
      app: { locals: { seniatTraceabilityService: { getLogs: jest.fn().mockResolvedValue({ error: 'Estado inválido' }) } } },
    };
    const res = makeRes();
    await getSeniatLogsController(req, res);
    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith({ error: 'Estado inválido' });
  });

  it('responde 404 cuando el intento no existe', async () => {
    const req: any = {
      params: { id: logRow.id },
      app: { locals: { seniatTraceabilityService: { getLogById: jest.fn().mockResolvedValue({ log: null, error: 'Intento de autorización no encontrado' }) } } },
    };
    const res = makeRes();
    await getSeniatLogByIdController(req, res);
    expect(res.status).toHaveBeenCalledWith(404);
  });

  it('responde 200 con el detalle del intento', async () => {
    const req: any = {
      params: { id: logRow.id },
      app: { locals: { seniatTraceabilityService: { getLogById: jest.fn().mockResolvedValue({ log: logRow }) } } },
    };
    const res = makeRes();
    await getSeniatLogByIdController(req, res);
    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith({ success: true, data: logRow });
  });
});
