import { useCallback, useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { useToast } from '@/components/ui/toast';
import { formatCurrency } from '@/lib/utils';
import {
  CollectionReport,
  CollectionReportFilters,
  reportsService,
} from '@/services/reports.service';
import { PAYMENT_METHOD_OPTIONS } from './payments.form';

const methodLabel = (method: string) =>
  PAYMENT_METHOD_OPTIONS.find((option) => option.value === method)?.label ?? method;

const statusLabel: Record<string, string> = {
  draft: 'Borrador',
  sent_to_seniat: 'Enviada al SENIAT',
  authorized: 'Autorizada',
  partial: 'Pago parcial',
  annulled: 'Anulada',
  paid: 'Pagada',
};

export function ReportsPage() {
  const [filters, setFilters] = useState<CollectionReportFilters>({
    date_from: '',
    date_to: '',
    currency: undefined,
    method: undefined,
    group_by: 'day',
  });
  const [report, setReport] = useState<CollectionReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);
  const { toast } = useToast();

  const activeFilters = {
    date_from: filters.date_from || undefined,
    date_to: filters.date_to || undefined,
    currency: filters.currency,
    method: filters.method,
    group_by: filters.group_by,
  };

  const loadReport = useCallback(async () => {
    setLoading(true);
    try {
      setReport(await reportsService.getCollectionReport(activeFilters));
    } catch (error: any) {
      toast('Error', error.response?.data?.error || 'No se pudo cargar el reporte', 'destructive');
    } finally {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filters.date_from, filters.date_to, filters.currency, filters.method, filters.group_by]);

  useEffect(() => {
    void loadReport();
  }, [loadReport]);

  async function handleExport() {
    setExporting(true);
    try {
      const blob = await reportsService.exportCsv(activeFilters);
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `reporte-recaudacion-${new Date().toISOString().slice(0, 10)}.csv`;
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 60000);
    } catch (error: any) {
      toast('Error', error.response?.data?.error || 'No se pudo exportar el CSV', 'destructive');
    } finally {
      setExporting(false);
    }
  }

  const maxSeries = Math.max(0, ...(report?.series.map((s) => s.total_collected) ?? []));
  const primaryCurrency = filters.currency ?? report?.by_currency[0]?.currency ?? 'VES';

  return (
    <div className="max-w-6xl mx-auto p-6 space-y-6">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Reportes de recaudación</h1>
          <p className="text-sm text-muted-foreground">Ingresos por pagos registrados, métodos y período</p>
        </div>
        <Button variant="outline" onClick={handleExport} disabled={exporting || loading}>
          {exporting ? 'Exportando...' : 'Exportar CSV'}
        </Button>
      </div>

      <Card>
        <CardContent className="pt-6">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
            <div className="space-y-1">
              <label htmlFor="report-date-from" className="text-sm font-medium text-gray-700">Desde</label>
              <Input
                id="report-date-from"
                type="date"
                value={filters.date_from ?? ''}
                onChange={(e) => setFilters((f) => ({ ...f, date_from: e.target.value }))}
              />
            </div>
            <div className="space-y-1">
              <label htmlFor="report-date-to" className="text-sm font-medium text-gray-700">Hasta</label>
              <Input
                id="report-date-to"
                type="date"
                value={filters.date_to ?? ''}
                onChange={(e) => setFilters((f) => ({ ...f, date_to: e.target.value }))}
              />
            </div>
            <div className="space-y-1">
              <label htmlFor="report-currency" className="text-sm font-medium text-gray-700">Moneda</label>
              <Select
                id="report-currency"
                value={filters.currency ?? ''}
                onChange={(e) => setFilters((f) => ({
                  ...f,
                  currency: (e.target.value || undefined) as CollectionReportFilters['currency'],
                }))}
              >
                <option value="">Todas</option>
                <option value="VES">VES</option>
                <option value="USD">USD</option>
                <option value="COP">COP</option>
              </Select>
            </div>
            <div className="space-y-1">
              <label htmlFor="report-method" className="text-sm font-medium text-gray-700">Método</label>
              <Select
                id="report-method"
                value={filters.method ?? ''}
                onChange={(e) => setFilters((f) => ({ ...f, method: e.target.value || undefined }))}
              >
                <option value="">Todos</option>
                {PAYMENT_METHOD_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>{option.label}</option>
                ))}
              </Select>
            </div>
            <div className="space-y-1">
              <label htmlFor="report-group-by" className="text-sm font-medium text-gray-700">Agrupar por</label>
              <Select
                id="report-group-by"
                value={filters.group_by}
                onChange={(e) => setFilters((f) => ({
                  ...f,
                  group_by: e.target.value as CollectionReportFilters['group_by'],
                }))}
              >
                <option value="day">Día</option>
                <option value="month">Mes</option>
                <option value="method">Método</option>
                <option value="currency">Moneda</option>
              </Select>
            </div>
          </div>
        </CardContent>
      </Card>

      {loading ? (
        <div className="flex h-40 items-center justify-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-medical-500" />
        </div>
      ) : report ? (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Card>
              <CardHeader className="pb-2"><CardTitle className="text-sm text-muted-foreground">Total recaudado</CardTitle></CardHeader>
              <CardContent className="text-2xl font-bold text-medical-600">
                {formatCurrency(report.summary.total_collected, primaryCurrency)}
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-2"><CardTitle className="text-sm text-muted-foreground">Pagos registrados</CardTitle></CardHeader>
              <CardContent className="text-2xl font-bold">{report.summary.payments_count}</CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-2"><CardTitle className="text-sm text-muted-foreground">Pago promedio</CardTitle></CardHeader>
              <CardContent className="text-2xl font-bold">
                {formatCurrency(report.summary.average_payment, primaryCurrency)}
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-2"><CardTitle className="text-sm text-muted-foreground">Saldo pendiente</CardTitle></CardHeader>
              <CardContent className="text-2xl font-bold text-amber-600">
                {formatCurrency(report.summary.invoices_outstanding, primaryCurrency)}
              </CardContent>
            </Card>
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <Card>
              <CardHeader><CardTitle className="text-lg">Serie de recaudación</CardTitle></CardHeader>
              <CardContent>
                {report.series.length === 0 ? (
                  <p className="text-sm text-muted-foreground">No hay pagos en el período seleccionado.</p>
                ) : (
                  <div className="space-y-3">
                    {report.series.map((point) => (
                      <div key={point.key} className="space-y-1">
                        <div className="flex justify-between text-sm">
                          <span className="font-medium">{methodLabel(point.key)}</span>
                          <span className="font-mono">
                            {formatCurrency(point.total_collected, primaryCurrency)}{' '}
                            <span className="text-xs text-muted-foreground">({point.payments_count})</span>
                          </span>
                        </div>
                        <div className="h-2 w-full rounded-full bg-gray-100">
                          <div
                            className="h-2 rounded-full bg-medical-500"
                            style={{ width: `${maxSeries > 0 ? (point.total_collected / maxSeries) * 100 : 0}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader><CardTitle className="text-lg">Por método de pago</CardTitle></CardHeader>
              <CardContent>
                {report.by_method.length === 0 ? (
                  <p className="text-sm text-muted-foreground">Sin datos de métodos de pago.</p>
                ) : (
                  <div className="divide-y divide-gray-100">
                    {report.by_method.map((item) => (
                      <div key={item.method} className="flex justify-between py-2 text-sm">
                        <span>{methodLabel(item.method)} <span className="text-xs text-muted-foreground">({item.payments_count})</span></span>
                        <span className="font-mono">{formatCurrency(item.total_collected, primaryCurrency)}</span>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader><CardTitle className="text-lg">Por moneda de factura</CardTitle></CardHeader>
              <CardContent>
                {report.by_currency.length === 0 ? (
                  <p className="text-sm text-muted-foreground">Sin datos por moneda.</p>
                ) : (
                  <div className="divide-y divide-gray-100">
                    {report.by_currency.map((item) => (
                      <div key={item.currency} className="flex justify-between py-2 text-sm">
                        <span>{item.currency} <span className="text-xs text-muted-foreground">({item.payments_count})</span></span>
                        <span className="font-mono">{formatCurrency(item.total_collected, primaryCurrency)}</span>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader><CardTitle className="text-lg">Principales clientes</CardTitle></CardHeader>
              <CardContent>
                {report.top_customers.length === 0 ? (
                  <p className="text-sm text-muted-foreground">Sin clientes con pagos.</p>
                ) : (
                  <div className="divide-y divide-gray-100">
                    {report.top_customers.map((customer) => (
                      <div key={customer.customer_name} className="flex justify-between py-2 text-sm">
                        <span>{customer.customer_name} <span className="text-xs text-muted-foreground">({customer.invoices_count} fact.)</span></span>
                        <span className="font-mono">{formatCurrency(customer.total_collected, primaryCurrency)}</span>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader><CardTitle className="text-lg">Estado de facturas del período</CardTitle></CardHeader>
            <CardContent>
              {report.by_status.length === 0 ? (
                <p className="text-sm text-muted-foreground">Sin facturas emitidas en el período.</p>
              ) : (
                <div className="flex flex-wrap gap-3">
                  {report.by_status.map((item) => (
                    <div key={item.status} className="rounded-lg border border-input px-4 py-2 text-sm">
                      <div className="font-medium text-gray-700">{statusLabel[item.status] ?? item.status}</div>
                      <div className="text-muted-foreground">{item.count} facturas · {formatCurrency(item.total, primaryCurrency)}</div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </>
      ) : null}
    </div>
  );
}
