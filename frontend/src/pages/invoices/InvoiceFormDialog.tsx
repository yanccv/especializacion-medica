import { useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { ModalActions, modalButtonClass } from '@/components/ui/modal';
import { useToast } from '@/components/ui/toast';
import { formatCurrency } from '@/lib/utils';
import { invoicesService } from '@/services/invoices.service';
import { patientsService } from '@/services/patients.service';
import { medicalServicesService, MedicalService } from '@/services/medicalServices.service';
import { taxRatesService } from '@/services/taxRates.service';
import { useAuth } from '@/hooks/useAuth';
import { Invoice, Patient } from '@/types';
import {
  INVOICE_CURRENCY_OPTIONS,
  InvoiceFormValues,
  emptyInvoiceForm,
  emptyInvoiceFormItem,
  estimateInvoiceTotals,
  toInvoicePayload,
  validateInvoiceForm,
} from './invoices.form';
import '../patients/PatientFormDialog.css';

interface Props {
  open: boolean;
  onClose: () => void;
  onCreated: (invoice: Invoice) => void;
}

const field = (label: string, id: string, required = false) => (
  <label htmlFor={id} className="text-sm font-medium text-gray-700">
    {label} {required && <span aria-hidden="true">*</span>}
  </label>
);

export function InvoiceFormDialog({ open, onClose, onCreated }: Props) {
  const [form, setForm] = useState<InvoiceFormValues>(() => emptyInvoiceForm());
  const [patients, setPatients] = useState<Patient[]>([]);
  const [services, setServices] = useState<MedicalService[]>([]);
  const [defaultVatRate, setDefaultVatRate] = useState('16');
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const { toast } = useToast();
  const { user } = useAuth();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  useEffect(() => {
    if (!open) return;
    setForm(emptyInvoiceForm());
    setFormError('');
    patientsService
      .list({ limit: 100 })
      .then((response) => setPatients(response.patients))
      .catch(() => {
        toast('Error', 'No se pudo cargar la lista de pacientes', 'destructive');
      });
    const doctorFilter = user && user.role_name !== 'administrador' ? { doctor_id: user.id } : {};
    medicalServicesService
      .list({ ...doctorFilter, limit: 200 })
      .then((response) => setServices(response.services))
      .catch(() => setServices([]));
    taxRatesService
      .getActive('IVA')
      .then((rate) => setDefaultVatRate(rate ? String(rate.percentage) : '16'))
      .catch(() => setDefaultVatRate('16'));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  function update<K extends keyof InvoiceFormValues>(key: K, value: InvoiceFormValues[K]) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  function updateItem(
    index: number,
    key: keyof InvoiceFormValues['items'][number],
    value: string | boolean
  ) {
    setForm((current) => ({
      ...current,
      items: current.items.map((item, i) => (i === index ? { ...item, [key]: value } : item)),
    }));
  }

  function handlePatientChange(patientId: string) {
    const selected = patients.find((p) => p.id === patientId);
    setForm((current) => ({
      ...current,
      patient_id: patientId,
      customer_name: selected?.full_name ?? current.customer_name,
    }));
  }

  function handleServiceChange(index: number, serviceId: string) {
    const selected = services.find((s) => s.id === serviceId);
    setForm((current) => ({
      ...current,
      currency: selected?.currency ?? current.currency,
      items: current.items.map((item, i) =>
        i === index
          ? {
              ...item,
              medical_service_id: serviceId,
              description: '',
              unit_price: selected ? String(selected.unit_price) : '',
              includes_iva: selected?.includes_iva ?? false,
              tax_rate: '',
            }
          : item
      ),
    }));
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const errors = validateInvoiceForm(form);
    if (Object.keys(errors).length > 0) {
      setFormError('Revise los campos marcados antes de continuar.');
      const firstKey = Object.keys(errors)[0];
      document.getElementById(`invoice-form-${firstKey}`)?.focus();
      return;
    }

    setSaving(true);
    setFormError('');
    try {
      const payload = toInvoicePayload(form);
      const created = await invoicesService.create(payload);
      toast('Éxito', `Factura ${created.invoice_number} creada correctamente`, 'success');
      onCreated(created);
    } catch (error: any) {
      const message = error.response?.data?.error || 'No se pudo crear la factura';
      setFormError(message);
      toast('Error', message, 'destructive');
    } finally {
      setSaving(false);
    }
  }

  const totals = estimateInvoiceTotals(form);

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="invoice-form-title"
      className="patient-dialog w-full max-w-3xl rounded-lg border border-border bg-background p-0 text-foreground shadow-xl"
      onClose={onClose}
    >
      <form
        aria-labelledby="invoice-form-title"
        onSubmit={handleSubmit}
        className="patient-form max-h-[90vh] space-y-5 overflow-y-auto p-6"
      >
        <div>
          <h1 id="invoice-form-title" className="text-xl font-semibold">Nueva factura</h1>
          <p className="text-sm text-muted-foreground">
            Complete los datos del cliente y los conceptos a facturar.
          </p>
        </div>

        {formError && (
          <p role="alert" className="rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-700">
            {formError}
          </p>
        )}

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="space-y-1">
            {field('Paciente', 'invoice-form-patient_id', true)}
            <Select
              id="invoice-form-patient_id"
              name="patient_id"
              className="min-h-12"
              required
              value={form.patient_id}
              onChange={(e) => handlePatientChange(e.target.value)}
            >
              <option value="">Seleccione un paciente</option>
              {patients.map((patient) => (
                <option key={patient.id} value={patient.id}>
                  {patient.full_name} · {patient.cedula}
                </option>
              ))}
            </Select>
          </div>

          <div className="space-y-1">
            {field('Nombre del cliente', 'invoice-form-customer_name', true)}
            <Input
              id="invoice-form-customer_name"
              name="customer_name"
              className="min-h-12"
              required
              value={form.customer_name}
              onChange={(e) => update('customer_name', e.target.value)}
            />
          </div>

          <div className="space-y-1">
            {field('RIF / Cédula del cliente', 'invoice-form-rif_customer')}
            <Input
              id="invoice-form-rif_customer"
              name="rif_customer"
              className="min-h-12"
              placeholder="V-12345678-9"
              value={form.rif_customer}
              onChange={(e) => update('rif_customer', e.target.value)}
            />
          </div>

          <div className="space-y-1">
            {field('Dirección', 'invoice-form-customer_address')}
            <Input
              id="invoice-form-customer_address"
              name="customer_address"
              className="min-h-12"
              value={form.customer_address}
              onChange={(e) => update('customer_address', e.target.value)}
            />
          </div>

          <div className="space-y-1">
            {field('Moneda', 'invoice-form-currency', true)}
            <Select
              id="invoice-form-currency"
              name="currency"
              className="min-h-12"
              value={form.currency}
              onChange={(e) => update('currency', e.target.value as InvoiceFormValues['currency'])}
            >
              {INVOICE_CURRENCY_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>{option.label}</option>
              ))}
            </Select>
          </div>

          <div className="space-y-1">
            {field('Fecha de vencimiento', 'invoice-form-due_date')}
            <Input
              id="invoice-form-due_date"
              name="due_date"
              type="date"
              className="min-h-12"
              value={form.due_date}
              onChange={(e) => update('due_date', e.target.value)}
            />
          </div>

          <div className="space-y-1">
            {field('IVA (%) — predeterminado del consultorio si se deja vacío', 'invoice-form-tax_rate')}
            <Input
              id="invoice-form-tax_rate"
              name="tax_rate"
              type="number"
              min="0"
              max="100"
              step="0.01"
              className="min-h-12"
              placeholder={`${defaultVatRate} (vigente)`}
              value={form.tax_rate}
              onChange={(e) => update('tax_rate', e.target.value)}
            />
          </div>

          <div className="space-y-1">
            {field('Retención ISLR (%) sobre subtotal', 'invoice-form-retention_rate')}
            <Input
              id="invoice-form-retention_rate"
              name="retention_rate"
              type="number"
              min="0"
              max="100"
              step="0.01"
              className="min-h-12"
              value={form.retention_rate}
              onChange={(e) => update('retention_rate', e.target.value)}
            />
          </div>
        </div>

        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-gray-900">Conceptos</h2>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setForm((current) => ({
                ...current,
                items: [...current.items, emptyInvoiceFormItem()],
              }))}
            >
              Agregar ítem
            </Button>
          </div>

          {form.items.map((item, index) => (
            <div key={index} className="grid grid-cols-1 gap-3 rounded-lg border border-input p-3 sm:grid-cols-12">
              <div className="space-y-1 sm:col-span-6">
                <label htmlFor={`invoice-form-items.${index}.medical_service_id`} className="text-xs font-medium text-gray-700">
                  Servicio del médico
                </label>
                <Select
                  id={`invoice-form-items.${index}.medical_service_id`}
                  className="min-h-11"
                  value={item.medical_service_id}
                  onChange={(e) => handleServiceChange(index, e.target.value)}
                >
                  <option value="">Concepto libre</option>
                  {services.map((service) => (
                    <option key={service.id} value={service.id}>
                      {service.name} · {service.currency} {service.unit_price}
                      {service.includes_iva ? ' (IVA incluido)' : ' (IVA no incluido)'}
                    </option>
                  ))}
                </Select>
                {item.medical_service_id && (
                  <div className="space-y-1">
                    <p className="text-xs font-medium text-gray-700">Nombre del servicio en la factura</p>
                    <p className="text-sm font-medium text-gray-900">
                      {services.find((s) => s.id === item.medical_service_id)?.name ?? 'Servicio seleccionado'}
                    </p>
                    <p className="text-[11px] text-muted-foreground">
                      {item.includes_iva
                        ? 'El precio del servicio ya incluye IVA; se desglosará en la factura.'
                        : 'El IVA se sumará al precio del servicio.'}
                    </p>
                  </div>
                )}
              </div>
              {!item.medical_service_id && (
                <div className="space-y-1 sm:col-span-6">
                  <label htmlFor={`invoice-form-items.${index}.description`} className="text-xs font-medium text-gray-700">
                    Descripción *
                  </label>
                  <Input
                    id={`invoice-form-items.${index}.description`}
                    className="min-h-11"
                    placeholder="Consulta médica, procedimiento..."
                    value={item.description}
                    onChange={(e) => updateItem(index, 'description', e.target.value)}
                  />
                </div>
              )}
              <div className="space-y-1 sm:col-span-2">
                <label htmlFor={`invoice-form-items.${index}.quantity`} className="text-xs font-medium text-gray-700">
                  Cantidad *
                </label>
                <Input
                  id={`invoice-form-items.${index}.quantity`}
                  type="number"
                  min="0.01"
                  step="any"
                  className="min-h-11"
                  value={item.quantity}
                  onChange={(e) => updateItem(index, 'quantity', e.target.value)}
                />
              </div>
              <div className="space-y-1 sm:col-span-2">
                <label htmlFor={`invoice-form-items.${index}.unit_price`} className="text-xs font-medium text-gray-700">
                  Precio unit. *
                </label>
                <Input
                  id={`invoice-form-items.${index}.unit_price`}
                  type="number"
                  min="0"
                  step="0.01"
                  className="min-h-11"
                  value={item.unit_price}
                  onChange={(e) => {
                    updateItem(index, 'unit_price', e.target.value);
                    if (item.medical_service_id) {
                      updateItem(index, 'medical_service_id', '');
                      updateItem(index, 'includes_iva', false);
                    }
                  }}
                />
              </div>
              <div className="space-y-1 sm:col-span-2">
                <label htmlFor={`invoice-form-items.${index}.tax_rate`} className="text-xs font-medium text-gray-700">
                  IVA %
                </label>
                <Input
                  id={`invoice-form-items.${index}.tax_rate`}
                  type="number"
                  min="0"
                  max="100"
                  step="0.01"
                  className="min-h-11"
                  placeholder={`${defaultVatRate} (vigente)`}
                  value={item.tax_rate}
                  onChange={(e) => updateItem(index, 'tax_rate', e.target.value)}
                />
              </div>
              <div className="flex items-end sm:col-span-1">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  aria-label={`Eliminar ítem ${index + 1}`}
                  disabled={form.items.length === 1}
                  onClick={() => setForm((current) => ({
                    ...current,
                    items: current.items.filter((_, i) => i !== index),
                  }))}
                >
                  ✕
                </Button>
              </div>
            </div>
          ))}
        </div>

        <div className="rounded-lg bg-muted/40 p-4 text-sm space-y-1">
          <div className="flex justify-between">
            <span>Subtotal</span>
            <span className="font-mono">{formatCurrency(totals.subtotal, form.currency)}</span>
          </div>
          <div className="flex justify-between">
            <span>IVA</span>
            <span className="font-mono">{formatCurrency(totals.tax_amount, form.currency)}</span>
          </div>
          {totals.retention_amount > 0 && (
            <div className="flex justify-between text-amber-700">
              <span>Retención ISLR</span>
              <span className="font-mono">-{formatCurrency(totals.retention_amount, form.currency)}</span>
            </div>
          )}
          <div className="flex justify-between border-t border-border pt-2 font-bold text-base">
            <span>Total estimado</span>
            <span className="font-mono text-medical-600">{formatCurrency(totals.total, form.currency)}</span>
          </div>
        </div>

        <ModalActions>
          <Button type="button" variant="outline" className={modalButtonClass} onClick={onClose} disabled={saving}>
            Cancelar
          </Button>
          <Button type="submit" className={modalButtonClass} disabled={saving}>
            {saving ? 'Creando...' : 'Crear factura'}
          </Button>
        </ModalActions>
      </form>
    </dialog>
  );
}
