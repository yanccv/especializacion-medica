import { useEffect, useRef, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { useToast } from '@/components/ui/toast';
import {
  Medication,
  MedicationInput,
  medicationsService,
} from '@/services/medications.service';
import './MedicationsManager.css';

const emptyForm: MedicationInput = {
  dcn: '',
  brand_name: '',
  concentration: '',
  pharmaceutical_form: 'tableta',
  mpps_registration_number: '',
  is_controlled: false,
  controlled_schedule: '',
  is_active: true,
};

const emptyMessage = '';

export function MedicationsManager() {
  const [medications, setMedications] = useState<Medication[]>([]);
  const [total, setTotal] = useState(0);
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [controlled, setControlled] = useState<'all' | 'true' | 'false'>('all');
  const [includeInactive, setIncludeInactive] = useState(false);
  const [form, setForm] = useState<MedicationInput>({ ...emptyForm });
  const [editingId, setEditingId] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [announcement, setAnnouncement] = useState(emptyMessage);
  const [pendingDelete, setPendingDelete] = useState<Medication | null>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const { toast } = useToast();

  async function load() {
    try {
      const result = await medicationsService.list({
        search: search || undefined,
        controlled: controlled === 'all' ? undefined : controlled === 'true',
        includeInactive,
        limit: 100,
      });
      setMedications(result.medications);
      setTotal(result.total);
    } catch (error: any) {
      toast('Error', error.response?.data?.error || 'No se pudo cargar el catálogo de medicamentos', 'destructive');
    }
  }

  useEffect(() => {
    load();
    // La carga depende solo de los filtros aplicados explícitamente.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search, controlled, includeInactive]);

  useEffect(() => {
    if (pendingDelete && dialogRef.current && !dialogRef.current.open) {
      dialogRef.current.showModal();
    }
  }, [pendingDelete]);

  function resetForm() {
    setForm({ ...emptyForm });
    setEditingId(null);
    setShowForm(false);
  }

  function edit(medication: Medication) {
    setForm({
      dcn: medication.dcn,
      brand_name: medication.brand_name ?? '',
      concentration: medication.concentration ?? '',
      pharmaceutical_form: medication.pharmaceutical_form ?? '',
      mpps_registration_number: medication.mpps_registration_number ?? '',
      is_controlled: medication.is_controlled,
      controlled_schedule: medication.controlled_schedule ?? '',
      is_active: medication.is_active,
    });
    setEditingId(medication.id);
    setShowForm(true);
  }

  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    try {
      setSaving(true);
      const payload: MedicationInput = {
        ...form,
        dcn: form.dcn.trim(),
        brand_name: form.brand_name?.trim() || null,
        concentration: form.concentration?.trim() || null,
        pharmaceutical_form: form.pharmaceutical_form?.trim() || null,
        mpps_registration_number: form.mpps_registration_number?.trim() || null,
        controlled_schedule: form.is_controlled ? form.controlled_schedule?.trim() || null : null,
      };
      if (editingId) {
        await medicationsService.update(editingId, payload);
        setAnnouncement('Medicamento actualizado');
        toast('Éxito', 'Medicamento actualizado', 'success');
      } else {
        await medicationsService.create(payload);
        setAnnouncement('Medicamento agregado');
        toast('Éxito', 'Medicamento agregado', 'success');
      }
      resetForm();
      await load();
    } catch (error: any) {
      const message = error.response?.data?.error || 'No se pudo guardar el medicamento';
      setAnnouncement(message);
      toast('Error', message, 'destructive');
    } finally {
      setSaving(false);
    }
  }

  async function confirmDelete() {
    const dialog = dialogRef.current;
    if (!dialog) return;
    const confirmed = dialog.returnValue === 'confirm';
    dialog.returnValue = '';
    const target = pendingDelete;
    setPendingDelete(null);
    if (!confirmed || !target) return;

    try {
      await medicationsService.remove(target.id);
      setAnnouncement(`Medicamento ${target.dcn} dado de baja`);
      toast('Éxito', 'Medicamento dado de baja', 'success');
      await load();
    } catch (error: any) {
      const message = error.response?.data?.error || 'No se pudo dar de baja el medicamento';
      setAnnouncement(message);
      toast('Error', message, 'destructive');
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Catálogo de medicamentos</CardTitle>
        <p className="text-sm text-muted-foreground">
          Gestiona los medicamentos disponibles para prescribir: DCN, registro MPPS y sustancias controladas.
        </p>
      </CardHeader>
      <CardContent className="space-y-5">
        <search>
          <form
            role="search"
            className="flex flex-wrap items-end gap-3"
            onSubmit={(event) => {
              event.preventDefault();
              setSearch(searchInput.trim());
            }}
          >
            <div className="min-w-56 flex-1 space-y-1">
              <label htmlFor="med-search" className="text-sm font-medium text-gray-600">Buscar</label>
              <Input
                id="med-search"
                type="search"
                className="min-h-12"
                value={searchInput}
                onChange={(event) => setSearchInput(event.target.value)}
                placeholder="DCN, marca o registro MPPS"
              />
            </div>
            <div className="space-y-1">
              <label htmlFor="med-controlled" className="text-sm font-medium text-gray-600">Tipo</label>
              <Select
                id="med-controlled"
                className="min-h-12"
                value={controlled}
                onChange={(event) => setControlled(event.target.value as 'all' | 'true' | 'false')}
              >
                <option value="all">Todos</option>
                <option value="false">Comunes</option>
                <option value="true">Controlados</option>
              </Select>
            </div>
            <label className="flex min-h-12 items-center gap-2 text-sm text-gray-700">
              <input
                type="checkbox"
                className="size-4 accent-medical-600"
                checked={includeInactive}
                onChange={(event) => setIncludeInactive(event.target.checked)}
              />
              Incluir dados de baja
            </label>
            <Button type="submit" variant="outline">Aplicar filtros</Button>
          </form>
        </search>

        <div className="flex items-center justify-between gap-3">
          <p className="text-sm text-muted-foreground">{total} medicamento(s)</p>
          <Button
            type="button"
            onClick={() => {
              resetForm();
              setShowForm(true);
            }}
          >
            Nuevo medicamento
          </Button>
        </div>

        {showForm && (
          <form
            aria-labelledby="med-form-title"
            className="space-y-4 rounded-lg border border-border p-4"
            onSubmit={save}
          >
            <h3 id="med-form-title" className="text-lg font-semibold">
              {editingId ? 'Editar medicamento' : 'Nuevo medicamento'}
            </h3>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
              <div className="space-y-1">
                <label htmlFor="med-dcn" className="text-sm font-medium text-gray-600">DCN *</label>
                <Input
                  id="med-dcn"
                  className="min-h-12"
                  required
                  maxLength={200}
                  value={form.dcn || ''}
                  onChange={(event) => setForm({ ...form, dcn: event.target.value })}
                  placeholder="Ibuprofeno"
                />
              </div>
              <div className="space-y-1">
                <label htmlFor="med-brand" className="text-sm font-medium text-gray-600">Marca / nombre comercial</label>
                <Input
                  id="med-brand"
                  className="min-h-12"
                  value={form.brand_name || ''}
                  onChange={(event) => setForm({ ...form, brand_name: event.target.value })}
                  placeholder="Advil"
                />
              </div>
              <div className="space-y-1">
                <label htmlFor="med-concentration" className="text-sm font-medium text-gray-600">Concentración</label>
                <Input
                  id="med-concentration"
                  className="min-h-12"
                  value={form.concentration || ''}
                  onChange={(event) => setForm({ ...form, concentration: event.target.value })}
                  placeholder="400 mg"
                />
              </div>
              <div className="space-y-1">
                <label htmlFor="med-form-pharmaceutical" className="text-sm font-medium text-gray-600">Forma farmacéutica</label>
                <Select
                  id="med-form-pharmaceutical"
                  className="min-h-12"
                  value={form.pharmaceutical_form || ''}
                  onChange={(event) => setForm({ ...form, pharmaceutical_form: event.target.value })}
                >
                  <option value="">Sin especificar</option>
                  <option value="tableta">Tableta</option>
                  <option value="cápsula">Cápsula</option>
                  <option value="jarabe">Jarabe</option>
                  <option value="ampolla">Ampolla</option>
                  <option value="inhalador">Inhalador</option>
                  <option value="polvo">Polvo</option>
                  <option value="otro">Otro</option>
                </Select>
              </div>
              <div className="space-y-1">
                <label htmlFor="med-mpps" className="text-sm font-medium text-gray-600">Registro MPPS</label>
                <Input
                  id="med-mpps"
                  className="min-h-12"
                  value={form.mpps_registration_number || ''}
                  onChange={(event) => setForm({ ...form, mpps_registration_number: event.target.value })}
                  placeholder="MPPS-123"
                />
              </div>
              <div className="space-y-1">
                <label htmlFor="med-schedule" className="text-sm font-medium text-gray-600">
                  Esquema de control {form.is_controlled ? '*' : '(solo controlados)'}
                </label>
                <Input
                  id="med-schedule"
                  className="min-h-12"
                  required={form.is_controlled}
                  value={form.controlled_schedule || ''}
                  onChange={(event) => setForm({ ...form, controlled_schedule: event.target.value })}
                  placeholder="Psicotrópico"
                />
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-6">
              <label className="flex min-h-12 items-center gap-2 text-sm text-gray-700">
                <input
                  type="checkbox"
                  className="size-4 accent-medical-600"
                  checked={form.is_controlled ?? false}
                  onChange={(event) => setForm({ ...form, is_controlled: event.target.checked })}
                />
                Sustancia controlada
              </label>
              <label className="flex min-h-12 items-center gap-2 text-sm text-gray-700">
                <input
                  type="checkbox"
                  className="size-4 accent-medical-600"
                  checked={form.is_active ?? true}
                  onChange={(event) => setForm({ ...form, is_active: event.target.checked })}
                />
                Activo
              </label>
            </div>
            <div className="flex gap-2">
              <Button type="submit" disabled={saving}>
                {saving ? 'Guardando...' : editingId ? 'Guardar cambios' : 'Agregar medicamento'}
              </Button>
              <Button type="button" variant="outline" onClick={resetForm}>Cancelar</Button>
            </div>
          </form>
        )}

        <div
          className="med-table-wrapper"
          role="region"
          aria-labelledby="med-table-caption"
          tabIndex={0}
        >
          <table className="med-table">
            <caption id="med-table-caption" className="sr-only">Medicamentos registrados</caption>
            <thead>
              <tr>
                <th scope="col">Medicamento</th>
                <th scope="col">Presentación</th>
                <th scope="col">Registro MPPS</th>
                <th scope="col">Control</th>
                <th scope="col">Estado</th>
                <th scope="col">Acciones</th>
              </tr>
            </thead>
            <tbody>
              {medications.length === 0 ? (
                <tr>
                  <td colSpan={6} className="text-center text-muted-foreground">No hay medicamentos que coincidan.</td>
                </tr>
              ) : (
                medications.map((medication) => (
                  <tr key={medication.id}>
                    <th scope="row">
                      {medication.dcn}
                      {medication.brand_name && (
                        <span className="block text-xs font-normal text-muted-foreground">{medication.brand_name}</span>
                      )}
                    </th>
                    <td>{[medication.concentration, medication.pharmaceutical_form].filter(Boolean).join(' · ') || '—'}</td>
                    <td>{medication.mpps_registration_number || '—'}</td>
                    <td>{medication.is_controlled ? `Controlado (${medication.controlled_schedule || 'sin esquema'})` : 'Común'}</td>
                    <td>{medication.is_active ? 'Activo' : 'Dado de baja'}</td>
                    <td>
                      <div className="flex flex-wrap gap-2">
                        <Button type="button" variant="outline" size="sm" onClick={() => edit(medication)}>Editar</Button>
                        <Button
                          type="button"
                          variant="destructive"
                          size="sm"
                          disabled={!medication.is_active}
                          onClick={() => setPendingDelete(medication)}
                        >
                          Dar de baja
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <p role="status" className="sr-only">{announcement}</p>
      </CardContent>

      <dialog
        ref={dialogRef}
        aria-labelledby="med-delete-title"
        onClose={confirmDelete}
        className="med-dialog"
      >
        <h1 id="med-delete-title" className="text-xl font-semibold">¿Dar de baja este medicamento?</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          {pendingDelete?.dcn} dejará de estar disponible para recetas. El registro se conserva para trazabilidad.
        </p>
        <form method="dialog" className="mt-5 flex justify-end gap-2">
          <button value="cancel" autoFocus className="med-dialog-button">Cancelar</button>
          <button value="confirm" className="med-dialog-button med-dialog-button-danger">Dar de baja</button>
        </form>
      </dialog>
    </Card>
  );
}
