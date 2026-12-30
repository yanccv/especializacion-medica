import { useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { ModalActions, modalButtonClass } from '@/components/ui/modal';
import { useToast } from '@/components/ui/toast';
import { invoicesService } from '@/services/invoices.service';
import { Invoice } from '@/types';
import { formatCurrency } from '@/lib/utils';
import {
  PAYMENT_METHOD_OPTIONS,
  PaymentCurrency,
  PaymentFormValues,
  emptyPaymentForm,
  toPaymentPayload,
  validatePaymentForm,
} from './payments.form';
import { DisplayAmounts } from './DisplayAmounts';
import {
  amountInDisplayCurrencies,
  computeBalanceInPaymentCurrency,
  computePaymentPreview,
  suggestPaymentForCurrency,
} from './invoiceDisplay';
import '../patients/PatientFormDialog.css';

interface Props {
  invoice: Invoice;
  open: boolean;
  onClose: () => void;
  onSaved: (invoice: Invoice) => void;
}

const field = (label: string, id: string, required = false) => (
  <label htmlFor={id} className="text-sm font-medium text-gray-700">
    {label} {required && <span aria-hidden="true">*</span>}
  </label>
);

export function PaymentFormDialog({ invoice, open, onClose, onSaved }: Props) {
  const balanceDue = invoice.balance_due ?? invoice.total;
  const [form, setForm] = useState<PaymentFormValues>(() => emptyPaymentForm(balanceDue, invoice.currency));
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const { toast } = useToast();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  useEffect(() => {
    if (!open) return;
    setForm(emptyPaymentForm(balanceDue, invoice.currency));
    setFormError('');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, invoice.id, balanceDue, invoice.currency]);

  function update<K extends keyof PaymentFormValues>(key: K, value: PaymentFormValues[K]) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const errors = validatePaymentForm(form, invoice.currency, balanceDue);
    if (Object.keys(errors).length > 0) {
      setFormError('Revise los campos marcados antes de continuar.');
      document.getElementById(`payment-${Object.keys(errors)[0]}`)?.focus();
      return;
    }

    setSaving(true);
    setFormError('');
    try {
      const payload = toPaymentPayload(form);
      const updated = await invoicesService.recordPayment(
        invoice.id,
        payload.amount!,
        payload.method!,
        payload.reference,
        {
          currency: payload.currency,
          notes: payload.notes,
          exchange_rate: payload.exchange_rate,
        }
      );
      toast('Éxito', 'Pago registrado correctamente', 'success');
      onSaved(updated);
    } catch (error: any) {
      const message = error.response?.data?.error || 'No se pudo registrar el pago';
      setFormError(message);
      toast('Error', message, 'destructive');
    } finally {
      setSaving(false);
    }
  }

  const showExchangeRate = form.currency !== invoice.currency;
  const preview = computePaymentPreview(form, invoice.currency as PaymentCurrency, balanceDue);
  const balanceConversion = computeBalanceInPaymentCurrency(
    form,
    invoice.currency as PaymentCurrency,
    balanceDue
  );

  function handleCurrencyChange(currency: PaymentCurrency) {
    const suggestion = suggestPaymentForCurrency(
      balanceDue,
      invoice.currency as PaymentCurrency,
      currency,
      invoice.display_amounts
    );
    setForm((current) => ({
      ...current,
      currency,
      amount: suggestion?.amount ?? (currency === invoice.currency ? current.amount : ''),
      exchange_rate: suggestion?.exchange_rate ?? '',
    }));
  }

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="payment-form-title"
      className="patient-dialog w-full max-w-lg rounded-lg border border-border bg-background p-0 text-foreground shadow-xl"
      onClose={onClose}
    >
      <form
        aria-labelledby="payment-form-title"
        onSubmit={handleSubmit}
        className="patient-form max-h-[90vh] space-y-5 overflow-y-auto p-6"
      >
        <div>
          <h1 id="payment-form-title" className="text-xl font-semibold">Registrar pago</h1>
          <p className="text-sm text-muted-foreground">
            Factura {invoice.invoice_number} · Saldo pendiente:{' '}
            <span className="font-semibold">{formatCurrency(balanceDue, invoice.currency)}</span>
          </p>
          <DisplayAmounts
            amounts={amountInDisplayCurrencies(balanceDue, invoice.display_amounts)}
            excludeCurrency={invoice.currency}
            invoiceCurrency={invoice.currency}
            compact
          />
        </div>

        {formError && (
          <p role="alert" className="rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-700">
            {formError}
          </p>
        )}

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="space-y-1">
            {field('Monto', 'payment-amount', true)}
            <Input
              id="payment-amount"
              name="amount"
              type="number"
              min="0.01"
              step="0.01"
              className="min-h-12"
              required
              value={form.amount}
              onChange={(e) => update('amount', e.target.value)}
            />
          </div>

          <div className="space-y-1">
            {field('Método de pago', 'payment-method', true)}
            <Select
              id="payment-method"
              name="method"
              className="min-h-12"
              required
              value={form.method}
              onChange={(e) => update('method', e.target.value)}
            >
              {PAYMENT_METHOD_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>{option.label}</option>
              ))}
            </Select>
          </div>

          <div className="space-y-1">
            {field('Moneda del pago', 'payment-currency', true)}
            <Select
              id="payment-currency"
              name="currency"
              className="min-h-12"
              value={form.currency}
              onChange={(e) => handleCurrencyChange(e.target.value as PaymentCurrency)}
            >
              <option value="VES">VES (Bolívar Digital)</option>
              <option value="USD">USD (Dólar)</option>
              <option value="COP">COP (Peso Colombiano)</option>
            </Select>
          </div>

          {showExchangeRate && (
            <div className="space-y-1">
              {field(`Tasa de cambio (a ${invoice.currency})`, 'payment-exchange_rate', true)}
              <Input
                id="payment-exchange_rate"
                name="exchange_rate"
                type="number"
                min="0.000001"
                step="any"
                className="min-h-12"
                required
                placeholder="Ej. 45.50"
                value={form.exchange_rate}
                onChange={(e) => update('exchange_rate', e.target.value)}
              />
            </div>
          )}

          <div className="space-y-1 md:col-span-2">
            {field('Referencia (transferencia / Pago Móvil)', 'payment-reference')}
            <Input
              id="payment-reference"
              name="reference"
              className="min-h-12"
              maxLength={100}
              value={form.reference}
              onChange={(e) => update('reference', e.target.value)}
              placeholder="N° de referencia o comprobante"
            />
          </div>

          <div className="space-y-1 md:col-span-2">
            {field('Notas', 'payment-notes')}
            <textarea
              id="payment-notes"
              name="notes"
              rows={2}
              maxLength={500}
              className="min-h-12 w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              value={form.notes}
              onChange={(e) => update('notes', e.target.value)}
            />
          </div>
        </div>

        {(balanceConversion || preview) && (
          <div
            role="status"
            aria-live="polite"
            className={`rounded-lg border p-4 text-sm space-y-1 ${
              preview?.exceedsBalance
                ? 'border-amber-300 bg-amber-50 text-amber-900'
                : 'border-medical-200 bg-medical-50 text-medical-900'
            }`}
          >
            {balanceConversion && (
              <div className="font-semibold">
                Debe pagar: {formatCurrency(balanceConversion.balanceInPaymentCurrency, form.currency)}
                {showExchangeRate && (
                  <span className="ml-2 font-normal">
                    (saldo de {formatCurrency(balanceDue, invoice.currency)} a
                    {' '}1 {form.currency} = {balanceConversion.exchangeRate} {invoice.currency})
                  </span>
                )}
              </div>
            )}
            {preview && (
              <>
                <div className="text-xs">
                  Pago ingresado:{' '}
                  <span className="font-mono font-medium">
                    {formatCurrency(preview.amount, preview.currency)}
                  </span>
                  {showExchangeRate && (
                    <span className="ml-1">
                      (equivale a {formatCurrency(preview.amountInInvoiceCurrency, invoice.currency)})
                    </span>
                  )}
                </div>
                <div className="text-xs">
                  {preview.exceedsBalance ? (
                    <span className="font-medium text-amber-800">
                      El monto supera el saldo pendiente ({formatCurrency(balanceDue, invoice.currency)})
                    </span>
                  ) : preview.isFullPayment ? (
                    <span className="font-medium text-green-700">Cancela el saldo pendiente de la factura</span>
                  ) : (
                    <>
                      Faltaría por pagar:{' '}
                      <span className="font-mono font-medium">
                        {formatCurrency(preview.remainingInInvoiceCurrency, invoice.currency)}
                      </span>
                      {showExchangeRate && (
                        <span className="ml-1">
                          ({formatCurrency(preview.remainingInPaymentCurrency, preview.currency)})
                        </span>
                      )}
                    </>
                  )}
                </div>
              </>
            )}
          </div>
        )}

        <ModalActions>
          <Button type="button" variant="outline" className={modalButtonClass} onClick={onClose} disabled={saving}>
            Cancelar
          </Button>
          <Button type="submit" className={modalButtonClass} disabled={saving}>
            {saving ? 'Registrando...' : 'Registrar pago'}
          </Button>
        </ModalActions>
      </form>
    </dialog>
  );
}
