import { useState, useEffect } from 'react';
import { Link, useParams } from 'react-router-dom';
import { invoicesService } from '@/services/invoices.service';
import { Invoice } from '@/types';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { formatCurrency, formatDateTime } from '@/lib/utils';
import { useToast } from '@/components/ui/toast';
import { Printer, CreditCard } from 'lucide-react';
import { seniatTraceabilityService, SeniatAuthorizationLog } from '@/services/seniatTraceability.service';
import { PaymentFormDialog } from './PaymentFormDialog';
import { PAYMENT_METHOD_OPTIONS } from './payments.form';
import { DisplayAmounts } from './DisplayAmounts';
import { amountInDisplayCurrencies } from './invoiceDisplay';

const methodLabel = (method: string) =>
  PAYMENT_METHOD_OPTIONS.find((option) => option.value === method)?.label ?? method;

export function InvoiceDetailPage() {
  const { id } = useParams();
  const [invoice, setInvoice] = useState<Invoice | null>(null);
  const [loading, setLoading] = useState(true);
  const [paymentDialogOpen, setPaymentDialogOpen] = useState(false);
  const [seniatLogs, setSeniatLogs] = useState<SeniatAuthorizationLog[]>([]);
  const { toast } = useToast();

  useEffect(() => {
    if (id) loadInvoice(id);
  }, [id]);

  async function loadInvoice(id: string) {
    try {
      setLoading(true);
      const response = await invoicesService.getById(id);
      setInvoice(response);
      seniatTraceabilityService.getInvoiceLogs(id)
        .then(setSeniatLogs)
        .catch(() => setSeniatLogs([]));
    } catch (error: any) {
      toast('Error', error.response?.data?.error || 'Error cargando factura', 'destructive');
    } finally {
      setLoading(false);
    }
  }

  async function handlePrint() {
    if (!invoice) return;
    try {
      const blob = await invoicesService.downloadPdf(invoice.id);
      const url = URL.createObjectURL(blob);
      const win = window.open(url, '_blank');
      if (!win) {
        const link = document.createElement('a');
        link.href = url;
        link.download = `factura-${invoice.invoice_number}.pdf`;
        link.click();
      }
      window.setTimeout(() => URL.revokeObjectURL(url), 60000);
    } catch (error: any) {
      toast('Error', error.response?.data?.error || 'Error al abrir el PDF de la factura', 'destructive');
    }
  }

  if (loading) {
    return (
      <div className="flex h-full items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-medical-500"></div>
      </div>
    );
  }

  if (!invoice) return <div>Factura no encontrada</div>;

  return (
    <div className="max-w-4xl mx-auto p-6 space-y-8">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div className="flex flex-col gap-2">
          <h1 className="text-2xl font-bold text-gray-900">Factura #{invoice.invoice_number}</h1>
          <p className="text-sm text-muted-foreground">Comprobante de pago electrónico</p>
        </div>
        <div className="flex gap-2">
          {invoice.status === 'draft' && (
            <Button onClick={() => {}}>Editar</Button>
          )}
          {invoice.status !== 'paid' && invoice.status !== 'annulled' && (
            <Button onClick={() => setPaymentDialogOpen(true)}>
              <CreditCard size={18} className="mr-2" />
              Registrar pago
            </Button>
          )}
          <Button variant="outline" onClick={handlePrint}>
            <Printer size={18} className="mr-2" />
            Imprimir
          </Button>
        </div>
      </div>

      <div className="flex flex-col lg:flex-row gap-8">
        <div className="lg:w-1/2 space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Emisor</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-2">
                <div className="font-bold text-lg">Consultorio Médico Especializado</div>
                <div className="text-sm text-muted-foreground">RIF: {invoice.rif_issuer}</div>
                <div className="text-sm text-muted-foreground">Av. Principal, Caracas, Distrito Capital</div>
                <div className="text-sm text-muted-foreground">Tel: 0212-5550000</div>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle>Cliente</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-2">
                <div className="font-bold text-lg">{invoice.customer_name}</div>
                {invoice.rif_customer && (
                  <div className="text-sm text-muted-foreground">RIF/Cédula: {invoice.rif_customer}</div>
                )}
                {invoice.customer_address && (
                  <div className="text-sm text-muted-foreground">{invoice.customer_address}</div>
                )}
              </div>
            </CardContent>
          </Card>
        </div>
        <div className="lg:w-1/2 space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Detalles de la Factura</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-2">
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Número de factura</span>
                  <span className="font-mono">{invoice.invoice_number}</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Fecha de emisión</span>
                  <span>{formatDateTime(invoice.issue_date)}</span>
                </div>
                {invoice.due_date && (
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">Fecha de vencimiento</span>
                    <span>{formatDateTime(invoice.due_date)}</span>
                  </div>
                )}
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Moneda</span>
                  <span>{invoice.currency}</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Método de pago</span>
                  <span>{invoice.payment_method || 'No especificado'}</span>
                </div>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle>Estado y Autorización SENIAT</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                <div className="flex items-center gap-2">
                  <Badge
                    variant={
                      invoice.status === 'authorized' ? 'success' :
                      invoice.status === 'paid' ? 'secondary' :
                      invoice.status === 'partial' ? 'warning' :
                      invoice.status === 'annulled' ? 'destructive' :
                      invoice.status === 'sent_to_seniat' ? 'warning' :
                      'default'
                    }
                  >
                    {invoice.status.replace('_', ' ')}
                  </Badge>
                </div>
                {invoice.seniat_authorization_number && (
                  <div className="flex items-center gap-2 text-sm">
                    <span className="text-muted-foreground">Autorización SENIAT:</span>
                    <span className="font-mono text-sm">{invoice.seniat_authorization_number}</span>
                  </div>
                )}
                {invoice.seniat_control_code && (
                  <div className="flex items-center gap-2 text-sm">
                    <span className="text-muted-foreground">Código de control:</span>
                    <span className="font-mono text-sm">{invoice.seniat_control_code}</span>
                  </div>
                )}
                {invoice.seniat_authorized_at && (
                  <div className="flex items-center gap-2 text-sm">
                    <span className="text-muted-foreground">Fecha de autorización:</span>
                    <span>{formatDateTime(invoice.seniat_authorized_at)}</span>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      <div className="bg-white border border-input rounded-xl p-6 shadow-sm">
        <div className="flex flex-col lg:flex-row gap-8">
          <div className="lg:flex-1">
            <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider mb-4">Conceptos</h3>
            <div className="space-y-3">
              {/* Items de la factura */}
              {(invoice.items ?? []).length === 0 ? (
                <div className="text-sm text-muted-foreground">Sin conceptos registrados</div>
              ) : (
                invoice.items!.map((item) => (
                  <div key={item.id} className="flex justify-between gap-4 py-2 border-b border-gray-100">
                    <span className="text-sm">
                      {item.description}
                      <span className="ml-1 text-xs text-muted-foreground">
                        × {item.quantity} · {formatCurrency(item.unit_price, invoice.currency)}
                        {item.tax_amount > 0 && ` · IVA ${item.tax_rate}%`}
                      </span>
                    </span>
                    <span className="text-sm font-mono whitespace-nowrap">
                      {formatCurrency(Number(item.unit_price) * Number(item.quantity), invoice.currency)}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>
          <div className="lg:w-64 space-y-4">
            <div className="flex justify-between py-2 text-sm">
              <span className="text-muted-foreground">Subtotal</span>
              <span className="font-mono">{formatCurrency(invoice.subtotal, invoice.currency)}</span>
            </div>
            <div className="flex justify-between py-2 text-sm">
              <span className="text-muted-foreground">IVA ({invoice.tax_rate}%)</span>
              <span className="font-mono">{formatCurrency(invoice.tax_amount, invoice.currency)}</span>
            </div>
            {invoice.retention_amount > 0 && (
              <div className="flex justify-between py-2 text-sm">
                <span className="text-muted-foreground">Retención ISLR</span>
                <span className="font-mono text-red-600">- {formatCurrency(invoice.retention_amount, invoice.currency)}</span>
              </div>
            )}
            <div className="flex justify-between py-3 border-t border-gray-200 pt-3">
              <span className="font-bold text-lg">Total</span>
              <span className="font-bold text-lg font-mono text-medical-600">{formatCurrency(invoice.total, invoice.currency)}</span>
            </div>
            <DisplayAmounts
              amounts={invoice.display_amounts}
              excludeCurrency={invoice.currency}
              invoiceCurrency={invoice.currency}
            />
            {invoice.paid_amount !== undefined && invoice.paid_amount > 0 && (
              <>
                <div className="flex justify-between py-1 text-sm">
                  <span className="text-muted-foreground">Pagado</span>
                  <span className="font-mono text-green-700">{formatCurrency(invoice.paid_amount, invoice.currency)}</span>
                </div>
                <div className="flex justify-between py-1 text-sm">
                  <span className="text-muted-foreground">Saldo pendiente</span>
                  <span className="font-mono">{formatCurrency(invoice.balance_due ?? 0, invoice.currency)}</span>
                </div>
                <DisplayAmounts
                  amounts={amountInDisplayCurrencies(invoice.balance_due ?? 0, invoice.display_amounts)}
                  excludeCurrency={invoice.currency}
                  invoiceCurrency={invoice.currency}
                  compact
                />
              </>
            )}
          </div>
        </div>
      </div>

      {invoice.payments && invoice.payments.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Historial de pagos</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="divide-y divide-gray-100">
              {invoice.payments.map((payment) => (
                <div key={payment.id} className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1 py-3">
                  <div className="space-y-1">
                    <div className="text-sm font-medium">{methodLabel(payment.method)}</div>
                    <div className="text-xs text-muted-foreground">
                      {formatDateTime(payment.paid_at)}
                      {payment.currency !== invoice.currency && ` · Tasa ${payment.exchange_rate}`}
                      {payment.reference && ` · Ref. ${payment.reference}`}
                      {payment.notes && ` · ${payment.notes}`}
                    </div>
                  </div>
                  <div className="text-sm font-mono font-semibold">
                    {formatCurrency(payment.amount, payment.currency)}
                    {payment.currency !== invoice.currency && (
                      <span className="ml-2 text-xs font-normal text-muted-foreground">
                        ({formatCurrency(payment.amount_in_invoice_currency, invoice.currency)})
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {seniatLogs.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Trazabilidad SENIAT</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="divide-y divide-gray-100">
              {seniatLogs.map((log) => (
                <div key={log.id} className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1 py-3">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <Badge
                        variant={log.response_status === 'accepted' ? 'success' :
                          log.response_status === 'rejected' ? 'warning' : 'destructive'}
                        size="sm"
                      >
                        {log.response_status}
                      </Badge>
                      <span className="text-xs text-muted-foreground">{formatDateTime(log.requested_at)}</span>
                    </div>
                    {log.error_message && <div className="text-xs text-red-600">{log.error_message}</div>}
                  </div>
                  <div className="text-xs font-mono text-muted-foreground">
                    {log.authorization_number && <span>Aut. {log.authorization_number}</span>}
                    {log.control_code && <span className="ml-2">Ctrl. {log.control_code}</span>}
                    {log.status_code !== null && <span className="ml-2">HTTP {log.status_code}</span>}
                  </div>
                </div>
              ))}
            </div>
            <div className="pt-3 text-right">
              <Link
                to={`/dashboard/seniat-logs?invoice_number=${encodeURIComponent(invoice.invoice_number)}`}
                className="text-sm font-medium text-medical-600 hover:underline"
              >
                Ver trazabilidad completa
              </Link>
            </div>
          </CardContent>
        </Card>
      )}

      <div className="bg-medical-50 rounded-xl p-4 mt-6">
        <div className="flex items-center gap-3 text-sm text-medical-800">
          <span className="text-medical-600">ℹ️</span>
          <div>
            <div className="font-medium">Factura electrónica autorizada por el SENIAT</div>
            <div className="text-xs">Este documento tiene validez fiscal según la normativa venezolana vigente.</div>
          </div>
        </div>
      </div>

      <PaymentFormDialog
        invoice={invoice}
        open={paymentDialogOpen}
        onClose={() => setPaymentDialogOpen(false)}
        onSaved={(updated) => {
          setInvoice(updated);
          setPaymentDialogOpen(false);
        }}
      />
    </div>
  );
}