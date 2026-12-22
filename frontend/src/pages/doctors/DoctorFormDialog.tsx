import { useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { useToast } from '@/components/ui/toast';
import { ModalActions, modalButtonClass } from '@/components/ui/modal';
import { usersService } from '@/services/users.service';
import { User } from '@/types';
import { DoctorFormValues, emptyDoctorForm, toDoctorFormValues, toDoctorPayload, validateDoctorForm } from './doctors.form';
import '../patients/PatientFormDialog.css';

interface RoleOption { id: string; name: string; }
interface Props {
  open: boolean;
  doctor: User | null;
  roles: RoleOption[];
  onClose: () => void;
  onSaved: () => void;
}

const field = (label: string, id: string, required = false) => (
  <label htmlFor={id} className="text-sm font-medium text-gray-700">
    {label} {required && <span aria-hidden="true">*</span>}
  </label>
);

export function DoctorFormDialog({ open, doctor, roles, onClose, onSaved }: Props) {
  const [form, setForm] = useState<DoctorFormValues>(emptyDoctorForm());
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');
  const dialogRef = useRef<HTMLDialogElement>(null);
  const { toast } = useToast();
  const isEdit = doctor !== null;

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const defaultRole = roles.find((r) => r.name === 'medico_titular')?.id || roles[0]?.id || '';
    setForm(doctor ? toDoctorFormValues(doctor) : emptyDoctorForm(defaultRole));
    setFormError('');
  }, [open, doctor, roles]);

  function update<K extends keyof DoctorFormValues>(key: K, value: DoctorFormValues[K]) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const errors = validateDoctorForm(form, isEdit);
    if (Object.keys(errors).length > 0) {
      setFormError('Revise los campos marcados antes de continuar.');
      document.getElementById(`doctor-${Object.keys(errors)[0]}`)?.focus();
      return;
    }
    setSaving(true);
    setFormError('');
    try {
      const payload = toDoctorPayload(form, isEdit);
      if (isEdit && doctor) await usersService.update(doctor.id, payload);
      else await usersService.create(payload);
      toast('Éxito', isEdit ? 'Médico actualizado' : 'Médico registrado', 'success');
      onSaved();
    } catch (error: any) {
      const message = error.response?.data?.error || 'No se pudo guardar el médico';
      setFormError(message);
      toast('Error', message, 'destructive');
    } finally {
      setSaving(false);
    }
  }

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="doctor-form-title"
      className="patient-dialog w-full max-w-2xl rounded-lg border border-border bg-background p-0 text-foreground shadow-xl"
      onClose={onClose}
    >
      <form aria-labelledby="doctor-form-title" onSubmit={handleSubmit} className="patient-form max-h-[90vh] space-y-5 overflow-y-auto p-6">
        <div>
          <h1 id="doctor-form-title" className="text-xl font-semibold">{isEdit ? 'Editar médico' : 'Nuevo médico'}</h1>
          <p className="text-sm text-muted-foreground">Los campos marcados con * son obligatorios.</p>
        </div>

        {formError && <p role="alert" className="rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-700">{formError}</p>}

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="space-y-1 md:col-span-2">
            {field('Nombre completo', 'doctor-full_name', true)}
            <Input id="doctor-full_name" name="full_name" className="min-h-12" required value={form.full_name} onChange={(e) => update('full_name', e.target.value)} />
          </div>
          <div className="space-y-1">
            {field('Cédula', 'doctor-cedula', true)}
            <Input id="doctor-cedula" name="cedula" className="min-h-12" required value={form.cedula} onChange={(e) => update('cedula', e.target.value)} placeholder="V-12345678" />
          </div>
          <div className="space-y-1">
            {field('Correo', 'doctor-email', true)}
            <Input id="doctor-email" name="email" type="email" className="min-h-12" required value={form.email} onChange={(e) => update('email', e.target.value)} />
          </div>
          <div className="space-y-1">
            {field(isEdit ? 'Nueva contraseña (opcional)' : 'Contraseña', 'doctor-password', !isEdit)}
            <Input id="doctor-password" name="password" type="password" className="min-h-12" required={!isEdit} minLength={isEdit ? undefined : 6} value={form.password} onChange={(e) => update('password', e.target.value)} placeholder={isEdit ? 'Dejar vacío para no cambiar' : 'Mínimo 6 caracteres'} />
          </div>
          <div className="space-y-1">
            {field('Rol', 'doctor-role_id', true)}
            <Select id="doctor-role_id" name="role_id" className="min-h-12" required value={form.role_id} onChange={(e) => update('role_id', e.target.value)}>
              <option value="">Seleccione un rol</option>
              {roles.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
            </Select>
          </div>
          <div className="space-y-1">
            {field('Matrícula MPPS', 'doctor-mpps_registration')}
            <Input id="doctor-mpps_registration" name="mpps_registration" className="min-h-12" value={form.mpps_registration} onChange={(e) => update('mpps_registration', e.target.value)} />
          </div>
          <div className="space-y-1">
            {field('Licencia / Colegio de Médicos', 'doctor-license_number')}
            <Input id="doctor-license_number" name="license_number" className="min-h-12" value={form.license_number} onChange={(e) => update('license_number', e.target.value)} />
          </div>
          <div className="space-y-1">
            {field('Teléfono', 'doctor-phone')}
            <Input id="doctor-phone" name="phone" type="tel" className="min-h-12" value={form.phone} onChange={(e) => update('phone', e.target.value)} />
          </div>
          <div className="space-y-1">
            {field('WhatsApp', 'doctor-whatsapp')}
            <Input id="doctor-whatsapp" name="whatsapp" type="tel" className="min-h-12" value={form.whatsapp} onChange={(e) => update('whatsapp', e.target.value)} />
          </div>
          <div className="space-y-1 md:col-span-2">
            {field('Dirección', 'doctor-address')}
            <Input id="doctor-address" name="address" className="min-h-12" value={form.address} onChange={(e) => update('address', e.target.value)} />
          </div>
          {isEdit && (
            <div className="space-y-1">
              {field('Estado', 'doctor-is_active')}
              <Select id="doctor-is_active" className="min-h-12" value={form.is_active ? 'true' : 'false'} onChange={(e) => update('is_active', e.target.value === 'true')}>
                <option value="true">Activo</option>
                <option value="false">Inactivo</option>
              </Select>
            </div>
          )}
        </div>

        <ModalActions>
          <Button type="button" variant="outline" className={modalButtonClass} onClick={onClose} disabled={saving}>Cancelar</Button>
          <Button type="submit" className={modalButtonClass} disabled={saving}>{saving ? 'Guardando...' : (isEdit ? 'Guardar cambios' : 'Registrar médico')}</Button>
        </ModalActions>
      </form>
    </dialog>
  );
}
