import { useCallback, useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { ModalActions, modalButtonClass } from '@/components/ui/modal';
import { useToast } from '@/components/ui/toast';
import { formatDateTime } from '@/lib/utils';
import {
  SeniatAuthorizationLog,
  SeniatLogStatus,
  SeniatTraceabilityFilters,
  SeniatTraceabilityResponseMeta,
  seniatTraceabilityService,
} from '@/services/seniatTraceability.service';
import '../patients/PatientFormDialog.css';

const statusLabels: Record<SeniatLogStatus, string> = {
  accepted: 'Aceptada',
  rejected: 'Rechazada',
  error: 'Error',
};

const statusVariant = (status: SeniatLogStatus) =>
  status === 'accepted' ? 'success' : status === 'rejected' ? 'warning' : 'destructive';

export function SeniatTraceabilityPage() {
  const [searchParams] = useSearchParams();
  const [filters, setFilters] = useState<SeniatTraceabilityFilters>({
    status: undefined,
    invoice_number: searchParams.get('invoice_number') ?? '',
    date_from: '',
    date_to: '',
    limit: 20,
    offset: 0,
  });
  const [logs, setLogs] = useState<SeniatAuthorizationLog[]>([]);
  const [meta, setMeta] = useState<SeniatTraceabilityResponseMeta | null>(null);
  const [loading, setLoading] = useState(true);
  const [detail, setDetail] = useState<SeniatAuthorizationLog | null>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const { toast } = useToast();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (detail && !dialog.open) dialog.showModal();
    if (!detail && dialog.open) dialog.close();
  }, [detail]);

  const activeFilters: SeniatTraceabilityFilters = {
    status: filters.status,
    invoice_number: filters.invoice_number?.trim() || undefined,
    date_from: filters.date_from || undefined,
    date_to: filters.date_to || undefined,
    limit: filters.limit,
    offset: filters.offset,
  };

  const loadLogs = useCallback(async () => {
    setLoading(true);
    try {
      const response = await seniatTraceabilityService.getAdminLogs(activeFilters);
      setLogs(response.logs);
      setMeta(response.meta);
    } catch (error: any) {
      toast('Error', error.response?.data?.error || 'No se pudo cargar la trazabilidad SENIAT', 'destructive');
    } finally {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filters.status, filters.invoice_number, filters.date_from, filters.date_to, filters.limit, filters.offset]);

  useEffect(() => {
    void loadLogs();
  }, [loadLogs]);

  async function openDetail(id: string) {
    try {
      setDetail(await seniatTraceabilityService.getLogDetail(id));
    } catch (error: any) {
      toast('Error', error.response?.data?.error || 'No se pudo cargar el detalle del intento', 'destructive');
    }
  }

  const summary = meta?.summary;
  const canPrev = (filters.offset ?? 0) > 0;
  const canNext = meta !== null && (filters.offset ?? 0) + (filters.limit ?? 20) < meta.total;

  return (
    <div className="max-w-7xl mx-auto p-6 space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Trazabilidad de autorizaciones SENIAT</h1>
        <p className="text-sm text-muted-foreground">
          Historial de envíos, respuestas, autorizaciones y errores por factura
        </p>
      </div>

      <Card>
        <CardContent className="pt-6">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
            <div className="space-y-1">
              <label htmlFor="trace-status" className="text-sm font-medium text-gray-700">Resultado</label>
              <Select
                id="trace-status"
                value={filters.status ?? ''}
                onChange={(e) => setFilters((f) => ({
                  ...f,
                  status: (e.target.value || undefined) as SeniatLogStatus | undefined,
                  offset: 0,
                }))}
              >
                <option value="">Todos</option>
                <option value="accepted">Aceptada</option>
                <option value="rejected">Rechazada</option>
                <option value="error">Error</option>
              </Select>
            </div>
            <div className="space-y-1">
              <label htmlFor="trace-invoice" className="text-sm font-medium text-gray-700">N° de factura</label>
              <Input
                id="trace-invoice"
                placeholder="Ej. A-00000001"
                value={filters.invoice_number ?? ''}
                onChange={(e) => setFilters((f) => ({ ...f, invoice_number: e.target.value, offset: 0 }))}
              />
            </div>
            <div className="space-y-1">
              <label htmlFor="trace-from" className="text-sm font-medium text-gray-700">Desde</label>
              <Input
                id="trace-from"
                type="date"
                value={filters.date_from ?? ''}
                onChange={(e) => setFilters((f) => ({ ...f, date_from: e.target.value, offset: 0 }))}
              />
            </div>
            <div className="space-y-1">
              <label htmlFor="trace-to" className="text-sm font-medium text-gray-700">Hasta</label>
              <Input
                id="trace-to"
                type="date"
                value={filters.date_to ?? ''}
                onChange={(e) => setFilters((f) => ({ ...f, date_to: e.target.value, offset: 0 }))}
              />
            </div>
            <div className="flex items-end">
              <Button variant="outline" onClick={() => void loadLogs()} className="w-full">
                Actualizar
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {summary && (
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
          <Card><CardHeader className="pb-2"><CardTitle className="text-sm text-muted-foreground">Intentos</CardTitle></CardHeader><CardContent className="text-2xl font-bold">{summary.total}</CardContent></Card>
          <Card><CardHeader className="pb-2"><CardTitle className="text-sm text-muted-foreground">Aceptadas</CardTitle></CardHeader><CardContent className="text-2xl font-bold text-green-700">{summary.accepted}</CardContent></Card>
          <Card><CardHeader className="pb-2"><CardTitle className="text-sm text-muted-foreground">Rechazadas</CardTitle></CardHeader><CardContent className="text-2xl font-bold text-amber-600">{summary.rejected}</CardContent></Card>
          <Card><CardHeader className="pb-2"><CardTitle className="text-sm text-muted-foreground">Errores</CardTitle></CardHeader><CardContent className="text-2xl font-bold text-red-600">{summary.error}</CardContent></Card>
          <Card><CardHeader className="pb-2"><CardTitle className="text-sm text-muted-foreground">Tasa de éxito</CardTitle></CardHeader><CardContent className="text-2xl font-bold text-medical-600">{summary.success_rate}%</CardContent></Card>
        </div>
      )}

      <Card className="p-0 overflow-hidden">
        {loading ? (
          <div className="flex h-40 items-center justify-center">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-medical-500" />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Solicitado</TableHead>
                  <TableHead>Factura</TableHead>
                  <TableHead>Resultado</TableHead>
                  <TableHead>Autorización</TableHead>
                  <TableHead>Código de control</TableHead>
                  <TableHead>HTTP</TableHead>
                  <TableHead>Detalle</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {logs.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={7} className="text-center py-8 text-muted-foreground">
                      No hay intentos de autorización para los filtros seleccionados
                    </TableCell>
                  </TableRow>
                ) : (
                  logs.map((log) => (
                    <TableRow key={log.id}>
                      <TableCell className="font-mono text-xs">{formatDateTime(log.requested_at)}</TableCell>
                      <TableCell className="font-medium">{log.invoice_number}</TableCell>
                      <TableCell>
                        <Badge variant={statusVariant(log.response_status)} size="sm">
                          {statusLabels[log.response_status] ?? log.response_status}
                        </Badge>
                        {log.error_message && (
                          <div className="mt-1 max-w-xs truncate text-xs text-red-600" title={log.error_message}>
                            {log.error_message}
                          </div>
                        )}
                      </TableCell>
                      <TableCell className="font-mono text-xs">{log.authorization_number || '-'}</TableCell>
                      <TableCell className="font-mono text-xs">{log.control_code || '-'}</TableCell>
                      <TableCell className="text-xs">{log.status_code ?? '-'}</TableCell>
                      <TableCell>
                        <Button size="sm" variant="outline" onClick={() => void openDetail(log.id)}>
                          Ver XML
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
        )}
      </Card>

      {meta && meta.total > (filters.limit ?? 20) && (
        <div className="flex items-center justify-between text-sm text-muted-foreground">
          <span>Mostrando {logs.length} de {meta.total} intentos</span>
          <div className="flex gap-2">
            <Button
              size="sm"
              variant="outline"
              disabled={!canPrev}
              onClick={() => setFilters((f) => ({ ...f, offset: Math.max(0, (f.offset ?? 0) - (f.limit ?? 20)) }))}
            >
              Anterior
            </Button>
            <Button
              size="sm"
              variant="outline"
              disabled={!canNext}
              onClick={() => setFilters((f) => ({ ...f, offset: (f.offset ?? 0) + (f.limit ?? 20) }))}
            >
              Siguiente
            </Button>
          </div>
        </div>
      )}

      <dialog
        ref={dialogRef}
        aria-labelledby="seniat-log-title"
        className="patient-dialog w-full max-w-3xl rounded-lg border border-border bg-background p-0 text-foreground shadow-xl"
        onClose={() => setDetail(null)}
      >
        {detail && (
          <div className="patient-form max-h-[90vh] space-y-4 overflow-y-auto p-6">
            <div>
              <h2 id="seniat-log-title" className="text-xl font-semibold">Detalle del intento SENIAT</h2>
              <p className="text-sm text-muted-foreground">
                Factura {detail.invoice_number} · {formatDateTime(detail.requested_at)} ·{' '}
                <Badge variant={statusVariant(detail.response_status)} size="sm">
                  {statusLabels[detail.response_status] ?? detail.response_status}
                </Badge>
              </p>
            </div>
            {detail.error_message && (
              <p role="alert" className="rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                {detail.error_message}
              </p>
            )}
            <div className="grid grid-cols-1 gap-2 text-sm sm:grid-cols-3">
              <div><span className="text-muted-foreground">Autorización: </span>{detail.authorization_number || '-'}</div>
              <div><span className="text-muted-foreground">Código de control: </span>{detail.control_code || '-'}</div>
              <div><span className="text-muted-foreground">Código HTTP: </span>{detail.status_code ?? '-'}</div>
            </div>
            <div className="space-y-1">
              <h3 className="text-sm font-semibold">XML enviado</h3>
              <pre className="max-h-64 overflow-auto rounded-md border border-input bg-muted/40 p-3 text-xs whitespace-pre-wrap break-all">
                {detail.request_xml || 'No disponible'}
              </pre>
            </div>
            <div className="space-y-1">
              <h3 className="text-sm font-semibold">Respuesta del SENIAT</h3>
              <pre className="max-h-64 overflow-auto rounded-md border border-input bg-muted/40 p-3 text-xs whitespace-pre-wrap break-all">
                {detail.response_xml || 'No disponible'}
              </pre>
            </div>
            <ModalActions>
              <Button type="button" variant="outline" className={modalButtonClass} onClick={() => setDetail(null)}>
                Cerrar
              </Button>
            </ModalActions>
          </div>
        )}
      </dialog>
    </div>
  );
}
