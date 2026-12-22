import { useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { useToast } from '@/components/ui/toast';
import { ModalActions, modalButtonClass } from '@/components/ui/modal';
import { Patient, PatientInput } from '@/types';
import { patientsService } from '@/services/patients.service';
import {
  emptyPatientForm,
  PatientFormValues,
  toPatientFormValues,
  toPatientPayload,
  validatePatientForm,
} from './patients.form';
import './PatientFormDialog.css';

interface PatientFormDialogProps {
  open: boolean;
  patient: Patient | null;
  onClose: () => void;
  onSaved: (patient: Patient) => void;
}

const field = (label: string, id: string, required = false) => (
  <label htmlFor={id} className="text-sm font-medium text-gray-700">
    {label} {required && <span aria-hidden="true">*</span>}
  </label>
);

export function PatientFormDialog({ open, patient, onClose, onSaved }: PatientFormDialogProps) {
  const [form, setForm] = useState<PatientFormValues>(emptyPatientForm);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');
  const dialogRef = useRef<HTMLDialogElement>(null);
  const { toast } = useToast();
  const today = new Date().toISOString().slice(0, 10);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  useEffect(() => {
    if (!open) return;
    setForm(patient ? toPatientFormValues(patient) : emptyPatientForm());
    setFormError('');
  }, [open, patient]);

  function update<K extends keyof PatientFormValues>(key: K, value: PatientFormValues[K]) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const errors = validatePatientForm(form);
    if (Object.keys(errors).length > 0) {
      setFormError('Revise los campos marcados antes de continuar.');
      document.getElementById(`patient-${Object.keys(errors)[0]}`)?.focus();
      return;
    }

    setSaving(true);
    setFormError('');
    try {
      const payload: PatientInput = toPatientPayload(form);
      const saved = patient
        ? await patientsService.update(patient.id, payload)
        : await patientsService.create(payload);
      toast('Éxito', patient ? 'Paciente actualizado' : 'Paciente agregado', 'success');
      onSaved(saved);
    } catch (error: any) {
      const message = error.response?.data?.error || 'No se pudo guardar el paciente';
      setFormError(message);
      toast('Error', message, 'destructive');
    } finally {
      setSaving(false);
    }
  }

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="patient-form-title"
      className="patient-dialog w-full max-w-3xl rounded-lg border border-border bg-background p-0 text-foreground shadow-xl"
      onClose={onClose}
    >
      <form
        aria-labelledby="patient-form-title"
        onSubmit={handleSubmit}
        className="patient-form max-h-[90vh] space-y-5 overflow-y-auto p-6"
      >
        <div>
          <h1 id="patient-form-title" className="text-xl font-semibold">
            {patient ? 'Editar paciente' : 'Nuevo paciente'}
          </h1>
          <p className="text-sm text-muted-foreground">
            Los campos marcados con * son obligatorios.
          </p>
        </div>

        {formError && (
          <p role="alert" className="rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-700">
            {formError}
          </p>
        )}

        <fieldset className="space-y-2">
          <legend className="text-sm font-medium text-gray-700">Tipo de cédula</legend>
          <div className="flex flex-wrap gap-6">
            {(['V', 'E'] as const).map((type) => (
              <label key={type} htmlFor={`patient-cedula-type-${type}`} className="flex min-h-12 items-center gap-2 text-sm text-gray-700">
                <input
                  id={`patient-cedula-type-${type}`}
                  type="radio"
                  name="cedula_type"
                  value={type}
                  checked={form.cedula_type === type}
                  onChange={() => update('cedula_type', type)}
                  className="size-4 accent-medical-600"
                />
                {type === 'V' ? 'Venezolana (V)' : 'Extranjera (E)'}
              </label>
            ))}
          </div>
        </fieldset>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="space-y-1">
            {field('Número de cédula', 'patient-cedula_number', true)}
            <span id="patient-cedula-hint" className="block text-xs text-muted-foreground">
              Entre 6 y 12 dígitos, sin puntos ni guiones.
            </span>
            <Input
              id="patient-cedula_number"
              name="cedula_number"
              className="min-h-12"
              required
              inputMode="numeric"
              pattern="\d{6,12}"
              autoFocus
              aria-describedby="patient-cedula-hint"
              value={form.cedula_number}
              onChange={(event) => update('cedula_number', event.target.value)}
              placeholder="12345678"
            />
          </div>
          <div className="space-y-1">
            {field('Nombre', 'patient-first_name', true)}
            <Input
              id="patient-first_name"
              name="first_name"
              className="min-h-12"
              required
              autoComplete="given-name"
              maxLength={100}
              value={form.first_name}
              onChange={(event) => update('first_name', event.target.value)}
              placeholder="Ana"
            />
          </div>
          <div className="space-y-1">
            {field('Apellido', 'patient-last_name', true)}
            <Input
              id="patient-last_name"
              name="last_name"
              className="min-h-12"
              required
              autoComplete="family-name"
              maxLength={100}
              value={form.last_name}
              onChange={(event) => update('last_name', event.target.value)}
              placeholder="Pérez"
            />
          </div>
          <div className="space-y-1">
            {field('Fecha de nacimiento', 'patient-birth_date', true)}
            <Input
              id="patient-birth_date"
              name="birth_date"
              type="date"
              className="min-h-12"
              required
              max={today}
              value={form.birth_date}
              onChange={(event) => update('birth_date', event.target.value)}
            />
          </div>
          <div className="space-y-1">
            {field('Género', 'patient-gender')}
            <Select
              id="patient-gender"
              name="gender"
              className="min-h-12"
              value={form.gender}
              onChange={(event) => update('gender', event.target.value)}
            >
              <option value="">Sin especificar</option>
              <option value="F">Femenino</option>
              <option value="M">Masculino</option>
              <option value="otro">Otro</option>
            </Select>
          </div>
          <div className="space-y-1">
            {field('Tipo de sangre', 'patient-blood_type')}
            <Select
              id="patient-blood_type"
              name="blood_type"
              className="min-h-12"
              value={form.blood_type}
              onChange={(event) => update('blood_type', event.target.value)}
            >
              <option value="">Sin especificar</option>
              {['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'].map((type) => (
                <option key={type} value={type}>{type}</option>
              ))}
            </Select>
          </div>
          <div className="space-y-1">
            {field('Teléfono fijo', 'patient-phone')}
            <Input
              id="patient-phone"
              name="phone"
              type="tel"
              className="min-h-12"
              autoComplete="tel"
              value={form.phone}
              onChange={(event) => update('phone', event.target.value)}
              placeholder="02125551234"
            />
          </div>
          <div className="space-y-1">
            {field('WhatsApp', 'patient-whatsapp')}
            <Input
              id="patient-whatsapp"
              name="whatsapp"
              type="tel"
              className="min-h-12"
              value={form.whatsapp}
              onChange={(event) => update('whatsapp', event.target.value)}
              placeholder="+584121234567"
            />
          </div>
          <div className="space-y-1 md:col-span-2">
            {field('Correo electrónico', 'patient-email')}
            <Input
              id="patient-email"
              name="email"
              type="email"
              className="min-h-12"
              autoComplete="email"
              value={form.email}
              onChange={(event) => update('email', event.target.value)}
              placeholder="ana@example.com"
            />
          </div>
          <div className="space-y-1 md:col-span-2">
            {field('Dirección', 'patient-address')}
            <textarea
              id="patient-address"
              name="address"
              rows={2}
              autoComplete="street-address"
              className="min-h-12 w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              value={form.address}
              onChange={(event) => update('address', event.target.value)}
            />
          </div>
          {(['state', 'city', 'parish', 'ivss_number'] as const).map((key) => (
            <div key={key} className="space-y-1">
              {field(
                { state: 'Estado', city: 'Municipio / ciudad', parish: 'Parroquia', ivss_number: 'N° IVSS' }[key],
                `patient-${key}`
              )}
              <Input
                id={`patient-${key}`}
                name={key}
                className="min-h-12"
                value={form[key]}
                onChange={(event) => update(key, event.target.value)}
              />
            </div>
          ))}
          <div className="space-y-1">
            {field('Contacto de emergencia', 'patient-emergency_contact_name')}
            <Input
              id="patient-emergency_contact_name"
              name="emergency_contact_name"
              className="min-h-12"
              value={form.emergency_contact_name}
              onChange={(event) => update('emergency_contact_name', event.target.value)}
            />
          </div>
          <div className="space-y-1">
            {field('Teléfono de emergencia', 'patient-emergency_contact_phone')}
            <Input
              id="patient-emergency_contact_phone"
              name="emergency_contact_phone"
              type="tel"
              className="min-h-12"
              value={form.emergency_contact_phone}
              onChange={(event) => update('emergency_contact_phone', event.target.value)}
            />
          </div>
          {(['allergies', 'chronic_conditions', 'current_medications'] as const).map((key) => (
            <div key={key} className="space-y-1 md:col-span-2">
              {field(
                { allergies: 'Alergias', chronic_conditions: 'Condiciones crónicas', current_medications: 'Medicamentos actuales' }[key],
                `patient-${key}`
              )}
              <textarea
                id={`patient-${key}`}
                name={key}
                rows={2}
                className="min-h-12 w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                value={form[key]}
                onChange={(event) => update(key, event.target.value)}
              />
            </div>
          ))}
        </div>

        <fieldset className="space-y-2 rounded-md border border-border p-4">
          <legend className="px-1 text-sm font-semibold text-gray-800">Consentimientos</legend>
          <label htmlFor="patient-consent_data_processing" className="flex min-h-12 items-start gap-2 text-sm text-gray-700">
            <input
              id="patient-consent_data_processing"
              name="consent_data_processing"
              type="checkbox"
              required
              className="mt-1 size-4 accent-medical-600"
              checked={form.consent_data_processing}
              onChange={(event) => update('consent_data_processing', event.target.checked)}
            />
            Autorizo el tratamiento de mis datos personales para la atención médica. *
          </label>
          <label htmlFor="patient-consent_marketing" className="flex min-h-12 items-center gap-2 text-sm text-gray-700">
            <input
              id="patient-consent_marketing"
              name="consent_marketing"
              type="checkbox"
              className="size-4 accent-medical-600"
              checked={form.consent_marketing}
              onChange={(event) => update('consent_marketing', event.target.checked)}
            />
            Acepto recibir información comercial.
          </label>
          <label htmlFor="patient-consent_whatsapp" className="flex min-h-12 items-center gap-2 text-sm text-gray-700">
            <input
              id="patient-consent_whatsapp"
              name="consent_whatsapp"
              type="checkbox"
              className="size-4 accent-medical-600"
              checked={form.consent_whatsapp}
              onChange={(event) => update('consent_whatsapp', event.target.checked)}
            />
            Acepto recordatorios y notificaciones por WhatsApp.
          </label>
        </fieldset>

        <ModalActions>
          <Button type="button" variant="outline" className={modalButtonClass} onClick={() => dialogRef.current?.close()} disabled={saving}>
            Cancelar
          </Button>
          <Button type="submit" className={modalButtonClass} disabled={saving}>
            {saving ? 'Guardando…' : 'Guardar paciente'}
          </Button>
        </ModalActions>
      </form>
    </dialog>
  );
}
