import { useEffect, useRef, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { ModalActions, modalButtonClass } from '@/components/ui/modal';
import { useToast } from '@/components/ui/toast';
import { useAuth } from '@/hooks/useAuth';
import { usersService } from '@/services/users.service';
import {
  MedicalService,
  MedicalServiceInput,
  medicalServicesService,
} from '@/services/medicalServices.service';
import { filterTitularDoctors } from './medicalServices.form';
import '../patients/PatientFormDialog.css';

const emptyForm: MedicalServiceInput = {
  doctor_id: '',
  name: '',
  description: '',
  unit_price: 0,
  currency: 'VES',
  includes_iva: false,
  is_active: true,
};

export function MedicalServicesManager() {
  const [services, setServices] = useState<MedicalService[]>([]);
  const [doctors, setDoctors] = useState<Array<{ id: string; full_name: string }>>([]);
  const [form, setForm] = useState<MedicalServiceInput>({ ...emptyForm });
  const [editingId, setEditingId] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [pendingDelete, setPendingDelete] = useState<MedicalService | null>(null);
  const [saving, setSaving] = useState(false);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const { toast } = useToast();
  const { user } = useAuth();

  async function load() {
    try {
      const result = await medicalServicesService.list({ include_inactive: true, limit: 200 });
      setServices(result.services);
    } catch (error: any) {
      toast('Error', error.response?.data?.error || 'No se pudo cargar el catálogo de servicios', 'destructive');
    }
  }

  useEffect(() => {
    void load();
    usersService
      .list({ limit: 200 })
      .then((res) => setDoctors(filterTitularDoctors(res.users)))
      .catch(() => setDoctors([]));
  }, []);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (pendingDelete && !dialog.open) dialog.showModal();
    if (!pendingDelete && dialog.open) dialog.close();
  }, [pendingDelete]);

  function resetForm() {
    setForm({
      ...emptyForm,
      doctor_id: user && user.role_name === 'medico_titular' ? user.id : '',
    });
    setEditingId(null);
    setShowForm(false);
  }

  function edit(service: MedicalService) {
    setForm({
      doctor_id: service.doctor_id,
      name: service.name,
      description: service.description ?? '',
      unit_price: service.unit_price,
      currency: service.currency,
      includes_iva: service.includes_iva,
      is_active: service.is_active,
    });
    setEditingId(service.id);
    setShowForm(true);
  }

  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!form.doctor_id) {
      toast('Error', 'Seleccione el médico que presta el servicio', 'destructive');
      return;
    }
    try {
      setSaving(true);
      const payload: MedicalServiceInput = {
        ...form,
        name: form.name.trim(),
        description: form.description?.trim() || null,
        unit_price: Number(form.unit_price),
      };
      if (editingId) {
        await medicalServicesService.update(editingId, payload);
        toast('Éxito', 'Servicio médico actualizado', 'success');
      } else {
        await medicalServicesService.create(payload);
        toast('Éxito', 'Servicio médico creado', 'success');
      }
      resetForm();
      await load();
    } catch (error: any) {
      toast('Error', error.response?.data?.error || 'No se pudo guardar el servicio', 'destructive');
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
      await medicalServicesService.delete(target.id);
      toast('Éxito', 'Servicio médico eliminado', 'success');
      await load();
    } catch (error: any) {
      toast('Error', error.response?.data?.error || 'No se pudo eliminar el servicio', 'destructive');
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Servicios médicos</CardTitle>
        <p className="text-sm text-muted-foreground">
          Catálogo de servicios por médico titular, seleccionables al crear facturas. Solo los usuarios con rol <strong>medico_titular</strong> pueden tener servicios; indique si el precio ya incluye IVA.
        </p>
      </CardHeader>
      <CardContent className="space-y-5">
        <div className="flex justify-end">
          <Button
            type="button"
            onClick={() => {
              resetForm();
              setShowForm(true);
            }}
          >
            Nuevo servicio
          </Button>
        </div>

        {showForm && (
          <form
            aria-labelledby="medical-service-form-title"
            className="space-y-4 rounded-lg border border-input p-4"
            onSubmit={save}
          >
            <h3 id="medical-service-form-title" className="text-lg font-semibold">
              {editingId ? 'Editar servicio médico' : 'Nuevo servicio médico'}
            </h3>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
              <div className="space-y-1">
                <label htmlFor="ms-doctor" className="text-sm font-medium text-gray-700">Médico titular *</label>
                <Select
                  id="ms-doctor"
                  className="min-h-12"
                  required
                  disabled={user?.role_name !== 'administrador'}
                  value={form.doctor_id}
                  onChange={(e) => setForm({ ...form, doctor_id: e.target.value })}
                >
                  <option value="">Seleccione un médico titular</option>
                  {doctors.map((doctor) => (
                    <option key={doctor.id} value={doctor.id}>{doctor.full_name}</option>
                  ))}
                </Select>
              </div>
              <div className="space-y-1">
                <label htmlFor="ms-name" className="text-sm font-medium text-gray-700">Nombre del servicio *</label>
                <Input
                  id="ms-name"
                  className="min-h-12"
                  required
                  maxLength={200}
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder="Consulta de traumatología"
                />
              </div>
              <div className="space-y-1">
                <label htmlFor="ms-description" className="text-sm font-medium text-gray-700">Descripción</label>
                <Input
                  id="ms-description"
                  className="min-h-12"
                  value={form.description ?? ''}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                />
              </div>
              <div className="space-y-1">
                <label htmlFor="ms-price" className="text-sm font-medium text-gray-700">Precio unitario *</label>
                <Input
                  id="ms-price"
                  type="number"
                  min="0"
                  step="0.01"
                  className="min-h-12"
                  required
                  value={form.unit_price}
                  onChange={(e) => setForm({ ...form, unit_price: Number(e.target.value) })}
                />
              </div>
              <div className="space-y-1">
                <label htmlFor="ms-currency" className="text-sm font-medium text-gray-700">Moneda</label>
                <Select
                  id="ms-currency"
                  className="min-h-12"
                  value={form.currency}
                  onChange={(e) => setForm({ ...form, currency: e.target.value as MedicalServiceInput['currency'] })}
                >
                  <option value="VES">VES</option>
                  <option value="USD">USD</option>
                  <option value="COP">COP</option>
                </Select>
              </div>
              <div className="flex flex-col justify-end gap-2">
                <label className="flex items-center gap-2 text-sm text-gray-700">
                  <input
                    type="checkbox"
                    className="size-4 accent-medical-600"
                    checked={form.includes_iva}
                    onChange={(e) => setForm({ ...form, includes_iva: e.target.checked })}
                  />
                  El precio incluye IVA
                </label>
                <label className="flex items-center gap-2 text-sm text-gray-700">
                  <input
                    type="checkbox"
                    className="size-4 accent-medical-600"
                    checked={form.is_active ?? true}
                    onChange={(e) => setForm({ ...form, is_active: e.target.checked })}
                  />
                  Activo
                </label>
              </div>
            </div>
            <div className="flex gap-2">
              <Button type="submit" disabled={saving}>
                {saving ? 'Guardando...' : editingId ? 'Guardar cambios' : 'Crear servicio'}
              </Button>
              <Button type="button" variant="outline" onClick={resetForm}>Cancelar</Button>
            </div>
          </form>
        )}

        <div className="overflow-x-auto rounded-lg border border-input">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Servicio</TableHead>
                <TableHead>Médico</TableHead>
                <TableHead>Precio</TableHead>
                <TableHead>IVA incluido</TableHead>
                <TableHead>Estado</TableHead>
                <TableHead>Acciones</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {services.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className="text-center py-6 text-muted-foreground">
                    No hay servicios médicos registrados
                  </TableCell>
                </TableRow>
              ) : (
                services.map((service) => (
                  <TableRow key={service.id}>
                    <TableCell>
                      <div className="font-medium">{service.name}</div>
                      {service.description && (
                        <div className="text-xs text-muted-foreground">{service.description}</div>
                      )}
                    </TableCell>
                    <TableCell>{service.doctor_name ?? '—'}</TableCell>
                    <TableCell className="font-mono">{service.currency} {service.unit_price}</TableCell>
                    <TableCell>{service.includes_iva ? 'Sí (desglosado)' : 'No (se suma)'}</TableCell>
                    <TableCell>{service.is_active ? 'Activo' : 'Inactivo'}</TableCell>
                    <TableCell>
                      <div className="flex gap-2">
                        <Button size="sm" variant="outline" onClick={() => edit(service)}>Editar</Button>
                        <Button size="sm" variant="destructive" onClick={() => setPendingDelete(service)}>Eliminar</Button>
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
        aria-labelledby="ms-delete-title"
        className="patient-dialog w-full max-w-md rounded-lg border border-border bg-background p-6 text-foreground shadow-xl"
        onClose={confirmDelete}
      >
        <h2 id="ms-delete-title" className="text-lg font-semibold">¿Eliminar servicio médico?</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          {pendingDelete?.name} dejará de estar disponible para nuevas facturas.
        </p>
        <ModalActions>
          <Button type="button" variant="outline" className={modalButtonClass} onClick={() => dialogRef.current?.close()}>
            Cancelar
          </Button>
          <Button type="button" variant="destructive" className={modalButtonClass} value="confirm" onClick={() => {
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
