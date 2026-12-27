import { useEffect, useRef, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { ModalActions, modalButtonClass } from '@/components/ui/modal';
import { useToast } from '@/components/ui/toast';
import {
  TaxRate,
  TaxRateInput,
  TaxRateType,
  taxRatesService,
} from '@/services/taxRates.service';
import '../patients/PatientFormDialog.css';

const today = () => new Date().toISOString().slice(0, 10);

const emptyForm = (taxType: TaxRateType = 'IVA'): TaxRateInput => ({
  tax_type: taxType,
  percentage: taxType === 'IVA' ? 16 : 3,
  effective_from: today(),
  effective_to: null,
});

export function TaxRatesManager() {
  const [rates, setRates] = useState<TaxRate[]>([]);
  const [filterType, setFilterType] = useState<'ALL' | TaxRateType>('ALL');
  const [form, setForm] = useState<TaxRateInput>(emptyForm());
  const [editingId, setEditingId] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [pendingDelete, setPendingDelete] = useState<TaxRate | null>(null);
  const [saving, setSaving] = useState(false);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const { toast } = useToast();

  async function load() {
    try {
      const result = await taxRatesService.list({
        tax_type: filterType === 'ALL' ? undefined : filterType,
        limit: 200,
      });
      setRates(result.tax_rates);
    } catch (error: any) {
      toast('Error', error.response?.data?.error || 'No se pudo cargar el catálogo de impuestos', 'destructive');
    }
  }

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filterType]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (pendingDelete && !dialog.open) dialog.showModal();
    if (!pendingDelete && dialog.open) dialog.close();
  }, [pendingDelete]);

  function resetForm(taxType: TaxRateType = 'IVA') {
    setForm(emptyForm(taxType));
    setEditingId(null);
    setShowForm(false);
  }

  function edit(rate: TaxRate) {
    setForm({
      tax_type: rate.tax_type,
      percentage: rate.percentage,
      effective_from: rate.effective_from,
      effective_to: rate.effective_to,
    });
    setEditingId(rate.id);
    setShowForm(true);
  }

  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    try {
      setSaving(true);
      const payload: TaxRateInput = {
        tax_type: form.tax_type,
        percentage: Number(form.percentage),
        effective_from: form.effective_from,
        effective_to: form.effective_to || null,
      };
      if (editingId) {
        await taxRatesService.update(editingId, payload);
        toast('Éxito', `${payload.tax_type} actualizado`, 'success');
      } else {
        await taxRatesService.create(payload);
        toast('Éxito', `${payload.tax_type} creado; tasa anterior cerrada si aplicaba`, 'success');
      }
      resetForm(payload.tax_type);
      await load();
    } catch (error: any) {
      toast('Error', error.response?.data?.error || 'No se pudo guardar la tasa', 'destructive');
    } finally {
      setSaving(false);
    }
  }

  async function confirmDelete() {
    const dialog = dialogRef.current;
    const confirmed = dialog?.returnValue === 'confirm';
    if (dialog) dialog.returnValue = '';
    const target = pendingDelete;
    setPendingDelete(null);
    if (!confirmed || !target) return;
    try {
      await taxRatesService.delete(target.id);
      toast('Éxito', 'Tasa tributaria eliminada', 'success');
      await load();
    } catch (error: any) {
      toast('Error', error.response?.data?.error || 'No se pudo eliminar la tasa', 'destructive');
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Impuestos: IVA e ISLR</CardTitle>
        <p className="text-sm text-muted-foreground">
          Administre las tasas por periodo. Fecha fin vacía indica que la tasa sigue vigente; al crear una nueva se cierra la anterior.
        </p>
      </CardHeader>
      <CardContent className="space-y-5">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div className="space-y-1">
            <label htmlFor="tax-filter-type" className="text-sm font-medium text-gray-700">Filtrar por impuesto</label>
            <Select
              id="tax-filter-type"
              className="min-h-11 w-48"
              value={filterType}
              onChange={(e) => setFilterType(e.target.value as 'ALL' | TaxRateType)}
            >
              <option value="ALL">Todos</option>
              <option value="IVA">IVA</option>
              <option value="ISLR">ISLR</option>
            </Select>
          </div>
          <Button
            type="button"
            onClick={() => {
              resetForm(filterType === 'ALL' ? 'IVA' : filterType);
              setShowForm(true);
            }}
          >
            Nueva tasa
          </Button>
        </div>

        {showForm && (
          <form
            aria-labelledby="tax-rate-form-title"
            className="space-y-4 rounded-lg border border-input p-4"
            onSubmit={save}
          >
            <h3 id="tax-rate-form-title" className="text-lg font-semibold">
              {editingId ? 'Editar tasa tributaria' : 'Nueva tasa tributaria'}
            </h3>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-5">
              <div className="space-y-1">
                <label htmlFor="tax-type" className="text-sm font-medium text-gray-700">Impuesto *</label>
                <Select
                  id="tax-type"
                  className="min-h-12"
                  required
                  value={form.tax_type}
                  onChange={(e) => setForm({ ...form, tax_type: e.target.value as TaxRateType })}
                >
                  <option value="IVA">IVA</option>
                  <option value="ISLR">ISLR (retención)</option>
                </Select>
              </div>
              <div className="space-y-1">
                <label htmlFor="tax-percentage" className="text-sm font-medium text-gray-700">Porcentaje (%) *</label>
                <Input
                  id="tax-percentage"
                  type="number"
                  min="0"
                  max="100"
                  step="0.01"
                  className="min-h-12"
                  required
                  value={form.percentage}
                  onChange={(e) => setForm({ ...form, percentage: Number(e.target.value) })}
                />
              </div>
              <div className="space-y-1">
                <label htmlFor="tax-from" className="text-sm font-medium text-gray-700">Fecha inicio *</label>
                <Input
                  id="tax-from"
                  type="date"
                  className="min-h-12"
                  required
                  value={form.effective_from}
                  onChange={(e) => setForm({ ...form, effective_from: e.target.value })}
                />
              </div>
              <div className="space-y-1">
                <label htmlFor="tax-to" className="text-sm font-medium text-gray-700">Fecha fin (vacío = vigente)</label>
                <Input
                  id="tax-to"
                  type="date"
                  className="min-h-12"
                  value={form.effective_to ?? ''}
                  onChange={(e) => setForm({ ...form, effective_to: e.target.value || null })}
                />
              </div>
              <div className="flex items-end">
                <div className="flex gap-2">
                  <Button type="submit" disabled={saving}>
                    {saving ? 'Guardando...' : editingId ? 'Guardar cambios' : 'Crear tasa'}
                  </Button>
                  <Button type="button" variant="outline" onClick={() => resetForm()}>Cancelar</Button>
                </div>
              </div>
            </div>
          </form>
        )}

        <div className="overflow-x-auto rounded-lg border border-input">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Impuesto</TableHead>
                <TableHead>Porcentaje</TableHead>
                <TableHead>Desde</TableHead>
                <TableHead>Hasta</TableHead>
                <TableHead>Vigencia</TableHead>
                <TableHead>Acciones</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rates.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className="text-center py-6 text-muted-foreground">
                    No hay tasas tributarias registradas
                  </TableCell>
                </TableRow>
              ) : (
                rates.map((rate) => (
                  <TableRow key={rate.id}>
                    <TableCell className="font-medium">{rate.tax_type}</TableCell>
                    <TableCell className="font-mono">{rate.percentage}%</TableCell>
                    <TableCell>{rate.effective_from}</TableCell>
                    <TableCell>{rate.effective_to ?? '—'}</TableCell>
                    <TableCell>{rate.effective_to === null ? 'Vigente' : 'Histórica'}</TableCell>
                    <TableCell>
                      <div className="flex gap-2">
                        <Button size="sm" variant="outline" onClick={() => edit(rate)}>Editar</Button>
                        <Button size="sm" variant="destructive" onClick={() => setPendingDelete(rate)}>Eliminar</Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>
      </CardContent>

      <dialog
        ref={dialogRef}
        aria-labelledby="tax-delete-title"
        className="patient-dialog w-full max-w-md rounded-lg border border-border bg-background p-6 text-foreground shadow-xl"
        onClose={confirmDelete}
      >
        <h2 id="tax-delete-title" className="text-lg font-semibold">¿Eliminar tasa tributaria?</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          {pendingDelete?.tax_type} {pendingDelete?.percentage}% ({pendingDelete?.effective_from}) se eliminará del catálogo.
        </p>
        <ModalActions>
          <Button type="button" variant="outline" className={modalButtonClass} onClick={() => dialogRef.current?.close()}>
            Cancelar
          </Button>
          <Button type="button" variant="destructive" className={modalButtonClass} onClick={() => {
            if (dialogRef.current) dialogRef.current.returnValue = 'confirm';
            dialogRef.current?.close();
          }}>
            Eliminar
          </Button>
        </ModalActions>
      </dialog>
    </Card>
  );
}
