import { useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { useToast } from '@/components/ui/toast';
import { ModalActions, modalButtonClass } from '@/components/ui/modal';
import { useAuth } from '@/hooks/useAuth';
import { appointmentsService } from '@/services/appointments.service';
import { patientsService } from '@/services/patients.service';
import { usersService } from '@/services/users.service';
import { Patient, User } from '@/types';
import {
  AppointmentFormValues,
  emptyAppointmentForm,
  toAppointmentPayload,
  toLocalDateTimeInputValue,
  validateAppointmentForm,
} from './appointments.form';
import '../patients/PatientFormDialog.css';

interface Props {
  open: boolean;
  onClose: () => void;
  onSaved: () => void;
}

const field = (label: string, id: string, required = false) => (
  <label htmlFor={id} className="text-sm font-medium text-gray-700">
    {label} {required && <span aria-hidden="true">*</span>}
  </label>
);

export function AppointmentFormDialog({ open, onClose, onSaved }: Props) {
  const { user } = useAuth();
  const [form, setForm] = useState<AppointmentFormValues>(emptyAppointmentForm(user?.id || ''));
  const [patients, setPatients] = useState<Patient[]>([]);
  const [doctors, setDoctors] = useState<User[]>([]);
  const [saving, setSaving] = useState(false);
  const [loadingOptions, setLoadingOptions] = useState(false);
  const [formError, setFormError] = useState('');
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
    const min = toLocalDateTimeInputValue(new Date(Date.now() + 30 * 60000));
    setForm((current) => ({
      ...emptyAppointmentForm(user?.id || ''),
      appointment_date: min,
      doctor_id: user?.id || current.doctor_id,
    }));
    setFormError('');
    void loadOptions();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, user?.id]);

  async function loadOptions() {
    try {
      setLoadingOptions(true);
      const [patientsRes, usersRes] = await Promise.allSettled([
        patientsService.list({ limit: 100 }),
        usersService.list({ limit: 100 }),
      ]);

      if (patientsRes.status === 'fulfilled') {
        setPatients(patientsRes.value.patients.filter((p) => !p.deleted_at));
      } else {
        setPatients([]);
      }

      if (usersRes.status === 'fulfilled') {
        const medicos = usersRes.value.users.filter(
          (u) => u.is_active !== false && u.role_name === 'medico_titular'
        );
        setDoctors(medicos);
        setForm((current) => {
          const currentIsValid = medicos.some((d) => d.id === current.doctor_id);
          if (currentIsValid) return current;
          const self = user && medicos.some((d) => d.id === user.id) ? user.id : '';
          const fallback = self || (medicos.length === 1 ? medicos[0].id : '');
          return { ...current, doctor_id: fallback };
        });
      } else {
        // Fallback: solo el usuario actual si es médico titular
        const fallback = user && user.role_name === 'medico_titular' ? [user] : [];
        setDoctors(fallback);
      }
    } finally {
      setLoadingOptions(false);
    }
  }

  function update<K extends keyof AppointmentFormValues>(key: K, value: AppointmentFormValues[K]) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const errors = validateAppointmentForm(form);
    if (Object.keys(errors).length > 0) {
      setFormError('Revise los campos marcados antes de continuar.');
      document.getElementById(`appointment-${Object.keys(errors)[0]}`)?.focus();
      return;
    }

    setSaving(true);
    setFormError('');
    try {
      await appointmentsService.create(toAppointmentPayload(form));
      toast('Éxito', 'Cita registrada', 'success');
      onSaved();
    } catch (error: any) {
      const message = error.response?.data?.error || 'No se pudo registrar la cita';
      setFormError(message);
      toast('Error', message, 'destructive');
    } finally {
      setSaving(false);
    }
  }

  const minDateTime = toLocalDateTimeInputValue(new Date(Date.now() + 60_000));

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="appointment-form-title"
      className="patient-dialog w-full max-w-2xl rounded-lg border border-border bg-background p-0 text-foreground shadow-xl"
      onClose={onClose}
    >
      <form
        aria-labelledby="appointment-form-title"
        onSubmit={handleSubmit}
        className="patient-form max-h-[90vh] space-y-5 overflow-y-auto p-6"
      >
        <div>
          <h1 id="appointment-form-title" className="text-xl font-semibold">Nueva cita</h1>
          <p className="text-sm text-muted-foreground">Los campos marcados con * son obligatorios.</p>
        </div>

        {formError && (
          <p role="alert" className="rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-700">
            {formError}
          </p>
        )}

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="space-y-1 md:col-span-2">
            {field('Paciente', 'appointment-patient_id', true)}
            <Select
              id="appointment-patient_id"
              name="patient_id"
              className="min-h-12"
              required
              value={form.patient_id}
              onChange={(e) => update('patient_id', e.target.value)}
              disabled={loadingOptions}
            >
              <option value="">{loadingOptions ? 'Cargando pacientes...' : 'Seleccione un paciente'}</option>
              {patients.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.full_name} ({p.cedula_type}-{p.cedula_number})
                </option>
              ))}
            </Select>
          </div>

          <div className="space-y-1">
            {field('Médico', 'appointment-doctor_id', true)}
            <Select
              id="appointment-doctor_id"
              name="doctor_id"
              className="min-h-12"
              required
              value={form.doctor_id}
              onChange={(e) => update('doctor_id', e.target.value)}
              disabled={loadingOptions}
            >
              <option value="">{loadingOptions ? 'Cargando médicos...' : (doctors.length ? 'Seleccione un médico' : 'No hay médicos titulares activos')}</option>
              {doctors.map((d) => (
                <option key={d.id} value={d.id}>{d.full_name || d.email}</option>
              ))}
            </Select>
          </div>

          <div className="space-y-1">
            {field('Fecha y hora', 'appointment-appointment_date', true)}
            <Input
              id="appointment-appointment_date"
              name="appointment_date"
              type="datetime-local"
              className="min-h-12"
              required
              min={minDateTime}
              value={form.appointment_date}
              onChange={(e) => update('appointment_date', e.target.value)}
            />
          </div>

          <div className="space-y-1">
            {field('Tipo de cita', 'appointment-type')}
            <Select id="appointment-type" name="type" className="min-h-12" value={form.type} onChange={(e) => update('type', e.target.value as AppointmentFormValues['type'])}>
              <option value="first_visit">Primera vez</option>
              <option value="control">Control</option>
              <option value="post_op">Post-operatorio</option>
              <option value="telemedicine">Telemedicina</option>
              <option value="home_visit">Domicilio</option>
            </Select>
          </div>

          <div className="space-y-1">
            {field('Duración (min)', 'appointment-duration_min', true)}
            <Input
              id="appointment-duration_min"
              name="duration_min"
              type="number"
              min={1}
              max={60}
              className="min-h-12"
              required
              value={form.duration_min}
              onChange={(e) => update('duration_min', e.target.value)}
            />
          </div>

          <div className="space-y-1">
            {field('Precio', 'appointment-price', true)}
            <Input
              id="appointment-price"
              name="price"
              type="number"
              min={0}
              step="0.01"
              className="min-h-12"
              required
              value={form.price}
              onChange={(e) => update('price', e.target.value)}
              placeholder="0.00"
            />
          </div>

          <div className="space-y-1">
            {field('Moneda', 'appointment-currency', true)}
            <Select id="appointment-currency" name="currency" className="min-h-12" value={form.currency} onChange={(e) => update('currency', e.target.value as AppointmentFormValues['currency'])}>
              <option value="VES">VES (Bs.)</option>
              <option value="USD">USD ($)</option>
              <option value="COP">COP ($)</option>
            </Select>
          </div>

          <div className="space-y-1 md:col-span-2">
            {field('Motivo', 'appointment-reason')}
            <Input id="appointment-reason" name="reason" className="min-h-12" value={form.reason} onChange={(e) => update('reason', e.target.value)} placeholder="Motivo de la consulta" />
          </div>

          <div className="space-y-1 md:col-span-2">
            {field('Notas', 'appointment-notes')}
            <textarea
              id="appointment-notes"
              name="notes"
              rows={2}
              className="min-h-12 w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              value={form.notes}
              onChange={(e) => update('notes', e.target.value)}
            />
          </div>
        </div>

        <ModalActions>
          <Button type="button" variant="outline" className={modalButtonClass} onClick={onClose} disabled={saving}>
            Cancelar
          </Button>
          <Button type="submit" className={modalButtonClass} disabled={saving}>
            {saving ? 'Guardando...' : 'Registrar cita'}
          </Button>
        </ModalActions>
      </form>
    </dialog>
  );
}
