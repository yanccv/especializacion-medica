import { useEffect, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { useToast } from '@/components/ui/toast';
import {
  CurrencyRate,
  CurrencyRateInput,
  currencyRatesService,
} from '@/services/currencyRates.service';

const today = () => new Date().toISOString().slice(0, 10);
const CURRENCIES = ['VES', 'USD', 'COP'] as const;

const emptyForm = (): CurrencyRateInput => ({
  from_currency: 'USD',
  to_currency: 'VES',
  rate: 0,
  effective_date: today(),
  source: 'manual',
});

export function CurrencyRatesManager() {
  const [rates, setRates] = useState<CurrencyRate[]>([]);
  const [form, setForm] = useState<CurrencyRateInput>(emptyForm());
  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);
  const { toast } = useToast();

  async function load() {
    try {
      setRates(await currencyRatesService.list());
    } catch (error: any) {
      toast('Error', error.response?.data?.error || 'No se pudieron cargar las tasas de cambio', 'destructive');
    }
  }

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    try {
      setSaving(true);
      await currencyRatesService.save({
        ...form,
        rate: Number(form.rate),
      });
      setForm(emptyForm());
      setShowForm(false);
      toast('Éxito', 'Tasa de cambio guardada', 'success');
      await load();
    } catch (error: any) {
      toast('Error', error.response?.data?.error || 'No se pudo guardar la tasa', 'destructive');
    } finally {
      setSaving(false);
    }
  }

  async function remove(rate: CurrencyRate) {
    if (!window.confirm(`¿Eliminar la tasa 1 ${rate.from_currency} = ${rate.rate} ${rate.to_currency} del ${rate.effective_date}?`)) {
      return;
    }
    try {
      await currencyRatesService.remove(rate.id);
      toast('Éxito', 'Tasa eliminada', 'success');
      await load();
    } catch (error: any) {
      toast('Error', error.response?.data?.error || 'No se pudo eliminar la tasa', 'destructive');
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Tasas de cambio vigentes</CardTitle>
        <p className="text-sm text-muted-foreground">
          Se aplican la o las más recientes con fecha de vigencia hasta hoy para mostrar el total de las facturas en cada moneda configurada.
          Formato: cuántas unidades de la moneda destino equivalen a 1 unidad de la origen (ej. 1 USD = 45 VES).
        </p>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex justify-end">
          <Button type="button" onClick={() => { setForm(emptyForm()); setShowForm((v) => !v); }}>
            {showForm ? 'Cerrar' : 'Nueva tasa'}
          </Button>
        </div>

        {showForm && (
          <form onSubmit={save} className="grid grid-cols-1 gap-3 rounded-lg border border-input p-4 sm:grid-cols-5">
            <div className="space-y-1">
              <label htmlFor="rate-from" className="text-sm font-medium text-gray-700">Desde *</label>
              <Select id="rate-from" value={form.from_currency} onChange={(e) => setForm({ ...form, from_currency: e.target.value as CurrencyRateInput['from_currency'] })}>
                {CURRENCIES.map((c) => <option key={c} value={c}>{c}</option>)}
              </Select>
            </div>
            <div className="space-y-1">
              <label htmlFor="rate-to" className="text-sm font-medium text-gray-700">Hacia *</label>
              <Select id="rate-to" value={form.to_currency} onChange={(e) => setForm({ ...form, to_currency: e.target.value as CurrencyRateInput['to_currency'] })}>
                {CURRENCIES.map((c) => <option key={c} value={c}>{c}</option>)}
              </Select>
            </div>
            <div className="space-y-1">
              <label htmlFor="rate-value" className="text-sm font-medium text-gray-700">Tasa *</label>
              <Input id="rate-value" type="number" step="any" min="0.000001" required value={form.rate || ''} onChange={(e) => setForm({ ...form, rate: Number(e.target.value) })} placeholder="Ej. 45.50" />
            </div>
            <div className="space-y-1">
              <label htmlFor="rate-date" className="text-sm font-medium text-gray-700">Vigente desde *</label>
              <Input id="rate-date" type="date" required value={form.effective_date} onChange={(e) => setForm({ ...form, effective_date: e.target.value })} />
            </div>
            <div className="flex items-end">
              <Button type="submit" disabled={saving} className="w-full">
                {saving ? 'Guardando...' : 'Guardar'}
              </Button>
            </div>
          </form>
        )}

        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Conversión</TableHead>
              <TableHead>Tasa</TableHead>
              <TableHead>Vigente desde</TableHead>
              <TableHead>Origen</TableHead>
              <TableHead className="text-right">Acción</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rates.length === 0 ? (
              <TableRow>
                <TableCell colSpan={5} className="text-center py-6 text-muted-foreground">
                  No hay tasas configuradas
                </TableCell>
              </TableRow>
            ) : (
              rates.map((rate) => (
                <TableRow key={rate.id}>
                  <TableCell className="font-medium">{rate.from_currency} → {rate.to_currency}</TableCell>
                  <TableCell className="font-mono">{rate.rate}</TableCell>
                  <TableCell>{rate.effective_date}</TableCell>
                  <TableCell>{rate.source}</TableCell>
                  <TableCell className="text-right">
                    <Button type="button" size="sm" variant="outline" onClick={() => void remove(rate)}>
                      Eliminar
                    </Button>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
}
