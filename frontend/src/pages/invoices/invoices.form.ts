import { CreateInvoiceData } from '@/services/invoices.service';

export type InvoiceCurrency = 'VES' | 'USD' | 'COP';

export interface InvoiceFormItem {
  medical_service_id: string;
  description: string;
  quantity: string;
  unit_price: string;
  tax_rate: string;
  includes_iva: boolean;
}

export interface InvoiceFormValues {
  patient_id: string;
  customer_name: string;
  rif_customer: string;
  customer_address: string;
  due_date: string;
  currency: InvoiceCurrency;
  tax_rate: string;
  retention_rate: string;
  items: InvoiceFormItem[];
}

export const INVOICE_CURRENCY_OPTIONS: Array<{ value: InvoiceCurrency; label: string }> = [
  { value: 'VES', label: 'VES (Bolívar Digital)' },
  { value: 'USD', label: 'USD (Dólar)' },
  { value: 'COP', label: 'COP (Peso Colombiano)' },
];

export function emptyInvoiceFormItem(): InvoiceFormItem {
  return {
    medical_service_id: '',
    description: '',
    quantity: '1',
    unit_price: '',
    tax_rate: '',
    includes_iva: false,
  };
}

export function emptyInvoiceForm(): InvoiceFormValues {
  return {
    patient_id: '',
    customer_name: '',
    rif_customer: '',
    customer_address: '',
    due_date: '',
    currency: 'VES',
    tax_rate: '',
    retention_rate: '',
    items: [emptyInvoiceFormItem()],
  };
}

function isRateInRange(value: string): boolean {
  const rate = Number(value);
  return Number.isFinite(rate) && rate >= 0 && rate <= 100;
}

export function validateInvoiceForm(values: InvoiceFormValues): Record<string, string> {
  const errors: Record<string, string> = {};

  if (!values.patient_id.trim()) {
    errors.patient_id = 'Seleccione un paciente.';
  }
  if (!values.customer_name.trim()) {
    errors.customer_name = 'Ingrese el nombre del cliente.';
  }
  if (!['VES', 'USD', 'COP'].includes(values.currency)) {
    errors.currency = 'Seleccione una moneda válida.';
  }

  if (values.due_date.trim()) {
    const today = new Date().toISOString().slice(0, 10);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(values.due_date) || values.due_date < today) {
      errors.due_date = 'La fecha de vencimiento no puede ser anterior a hoy.';
    }
  }

  if (values.tax_rate.trim() && !isRateInRange(values.tax_rate)) {
    errors.tax_rate = 'El IVA debe estar entre 0 y 100.';
  }
  if (values.retention_rate.trim() && !isRateInRange(values.retention_rate)) {
    errors.retention_rate = 'La retención ISLR debe estar entre 0 y 100.';
  }

  if (!values.items || values.items.length === 0) {
    errors.items = 'La factura debe tener al menos un ítem.';
  } else {
    values.items.forEach((item, index) => {
      if (!item.medical_service_id.trim() && !item.description.trim()) {
        errors[`items.${index}.description`] = 'Ingrese una descripción.';
      }
      const quantity = Number(item.quantity);
      if (!item.quantity.trim() || !Number.isFinite(quantity) || quantity <= 0) {
        errors[`items.${index}.quantity`] = 'La cantidad debe ser mayor a cero.';
      }
      const price = Number(item.unit_price);
      if (!item.unit_price.trim() || !Number.isFinite(price) || price < 0) {
        errors[`items.${index}.unit_price`] = 'Ingrese un precio unitario válido.';
      }
      if (item.tax_rate.trim() && !isRateInRange(item.tax_rate)) {
        errors[`items.${index}.tax_rate`] = 'El IVA del ítem debe estar entre 0 y 100.';
      }
    });
  }

  return errors;
}

export function toInvoicePayload(values: InvoiceFormValues): CreateInvoiceData {
  return {
    patient_id: values.patient_id.trim(),
    customer_name: values.customer_name.trim(),
    rif_customer: values.rif_customer.trim() || undefined,
    customer_address: values.customer_address.trim() || undefined,
    due_date: values.due_date.trim() || undefined,
    currency: values.currency,
    tax_rate: values.tax_rate.trim() ? Number(values.tax_rate) : undefined,
    retention_rate: values.retention_rate.trim() ? Number(values.retention_rate) : undefined,
    items: values.items.map((item) => {
      const medical_service_id = item.medical_service_id.trim() || undefined;
      return {
        medical_service_id,
        // Para servicios médicos solo se envía el ID: el backend resuelve el nombre del catálogo.
        ...(medical_service_id ? {} : { description: item.description.trim() }),
        quantity: Number(item.quantity),
        unit_price: Number(item.unit_price),
        tax_rate: item.tax_rate.trim() ? Number(item.tax_rate) : undefined,
        includes_iva: item.includes_iva,
      };
    }),
  };
}

export function estimateInvoiceTotals(values: InvoiceFormValues) {
  const defaultRate = values.tax_rate.trim() ? Number(values.tax_rate) : 16;
  let subtotal = 0;
  let taxAmount = 0;

  for (const item of values.items) {
    const quantity = Number(item.quantity) || 0;
    const unitPrice = Number(item.unit_price) || 0;
    const rate = item.tax_rate.trim() ? Number(item.tax_rate) : defaultRate;
    const grossLine = quantity * unitPrice;
    const lineTotal = item.includes_iva ? grossLine / (1 + rate / 100) : grossLine;
    const lineTax = item.includes_iva ? grossLine - lineTotal : lineTotal * (rate / 100);
    subtotal += lineTotal;
    taxAmount += lineTax;
  }

  const retentionRate = values.retention_rate.trim() ? Number(values.retention_rate) : 0;
  const retentionAmount = subtotal * (retentionRate / 100);
  const round = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;

  return {
    subtotal: round(subtotal),
    tax_amount: round(taxAmount),
    retention_amount: round(retentionAmount),
    total: round(subtotal + taxAmount - retentionAmount),
  };
}
