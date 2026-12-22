import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';
import { useToast } from '@/components/ui/toast';
import { patientsService } from '@/services/patients.service';
import { consultationsService } from '@/services/consultations.service';
import { icd10Service, Icd10Code } from '@/services/icd10.service';
import {
  clinicTemplatesService,
  ClinicConsultationTemplate,
  TemplateField,
} from '@/services/clinic-templates.service';
import { Patient } from '@/types';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { ModalActions, modalButtonClass } from '@/components/ui/modal';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';

type FieldValue = string | number | boolean;

function defaultValue(field: TemplateField): FieldValue {
  if (field.type === 'checkbox') return false;
  if (field.type === 'number') return '';
  return '';
}

function normalizeValue(field: TemplateField, raw: string | boolean): FieldValue {
  if (field.type === 'checkbox') return Boolean(raw);
  if (field.type === 'number') {
    if (raw === '' || raw === null || raw === undefined) return '';
    const n = Number(raw);
    return Number.isFinite(n) ? n : '';
  }
  return String(raw);
}

export function ConsultationCreatePage() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { toast } = useToast();

  const [patients, setPatients] = useState<Patient[]>([]);
  const [templates, setTemplates] = useState<ClinicConsultationTemplate[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [patientId, setPatientId] = useState('');
  const [templateId, setTemplateId] = useState('');
  const [chiefComplaint, setChiefComplaint] = useState('');
  const [diagnosisNotes, setDiagnosisNotes] = useState('');
  const [treatmentPlan, setTreatmentPlan] = useState('');
  const [followUp, setFollowUp] = useState('');
  const [vitals, setVitals] = useState({
    temperature: '',
    pulse: '',
    blood_pressure_systolic: '',
    blood_pressure_diastolic: '',
    weight: '',
    spo2: '',
  });
  const [customValues, setCustomValues] = useState<Record<string, FieldValue>>({});

  // CIE-10 (Task 2.6)
  const [icd10Query, setIcd10Query] = useState('');
  const [icd10Results, setIcd10Results] = useState<Icd10Code[]>([]);
  const [icd10Frequent, setIcd10Frequent] = useState<Icd10Code[]>([]);
  const [selectedDiagnoses, setSelectedDiagnoses] = useState<Icd10Code[]>([]);
  const [primaryDiagnosisCode, setPrimaryDiagnosisCode] = useState<string>('');

  useEffect(() => {
    async function load() {
      try {
        setLoading(true);
        const [patientsRes, templatesRes] = await Promise.all([
          patientsService.list({ limit: 100 }),
          clinicTemplatesService.list(),
        ]);
        setPatients(patientsRes.patients);
        setTemplates(templatesRes);
        const active = templatesRes.find((t) => t.is_active) ?? templatesRes[0];
        if (active) setTemplateId(active.id);
      } catch (error: any) {
        toast('Error', error.response?.data?.error || 'No se pudo cargar el formulario', 'destructive');
      } finally {
        setLoading(false);
      }
    }
    load();
  }, [toast]);

  const selectedTemplate = useMemo(
    () => templates.find((t) => t.id === templateId) ?? null,
    [templates, templateId]
  );

  useEffect(() => {
    async function loadFrequent() {
      const specialtyId = selectedTemplate?.specialty_id;
      if (!specialtyId) {
        setIcd10Frequent([]);
        return;
      }
      try {
        const codes = await icd10Service.getFrequentBySpecialty(specialtyId);
        setIcd10Frequent(codes);
      } catch {
        setIcd10Frequent([]);
      }
    }
    loadFrequent();
  }, [selectedTemplate?.specialty_id]);

  useEffect(() => {
    const q = icd10Query.trim();
    if (q.length < 2) {
      setIcd10Results([]);
      return;
    }
    const handle = window.setTimeout(async () => {
      try {
        const res = await icd10Service.list(q, 10);
        setIcd10Results(res.codes ?? []);
      } catch {
        setIcd10Results([]);
      }
    }, 250);
    return () => window.clearTimeout(handle);
  }, [icd10Query]);

  function addDiagnosis(code: Icd10Code) {
    setSelectedDiagnoses((prev) => {
      if (prev.some((c) => c.code === code.code)) return prev;
      const next = [...prev, code];
      if (!primaryDiagnosisCode) setPrimaryDiagnosisCode(code.code);
      return next;
    });
    setIcd10Query('');
    setIcd10Results([]);
  }

  function removeDiagnosis(code: string) {
    setSelectedDiagnoses((prev) => {
      const next = prev.filter((c) => c.code !== code);
      if (primaryDiagnosisCode === code) {
        setPrimaryDiagnosisCode(next[0]?.code ?? '');
      }
      return next;
    });
  }

  const visibleFields = useMemo(
    () =>
      (selectedTemplate?.fields ?? [])
        .filter((f) => f.visible !== false)
        .slice()
        .sort((a, b) => (a.order ?? 0) - (b.order ?? 0)),
    [selectedTemplate]
  );

  useEffect(() => {
    if (!selectedTemplate) {
      setCustomValues({});
      return;
    }
    const next: Record<string, FieldValue> = {};
    for (const field of selectedTemplate.fields ?? []) {
      next[field.name] = defaultValue(field);
    }
    setCustomValues(next);
  }, [selectedTemplate]);

  function setCustomField(field: TemplateField, raw: string | boolean) {
    setCustomValues((prev) => ({ ...prev, [field.name]: normalizeValue(field, raw) }));
  }

  function toNumber(value: string): number | undefined {
    if (value === '' || value === null || value === undefined) return undefined;
    const n = Number(value);
    return Number.isFinite(n) ? n : undefined;
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!user?.id) {
      toast('Error', 'Usuario no autenticado', 'destructive');
      return;
    }
    if (!patientId) {
      toast('Error', 'Selecciona un paciente', 'destructive');
      return;
    }

    for (const field of visibleFields) {
      if (!field.required) continue;
      const value = customValues[field.name];
      const empty =
        value === '' || value === null || value === undefined || value === false;
      if (field.type === 'checkbox' ? value !== true : empty) {
        toast('Error', `El campo "${field.label}" es obligatorio`, 'destructive');
        return;
      }
    }

    const vital_signs: Record<string, number> = {};
    const temp = toNumber(vitals.temperature);
    const pulse = toNumber(vitals.pulse);
    const sys = toNumber(vitals.blood_pressure_systolic);
    const dia = toNumber(vitals.blood_pressure_diastolic);
    const weight = toNumber(vitals.weight);
    const spo2 = toNumber(vitals.spo2);
    if (temp !== undefined) vital_signs.temperature = temp;
    if (pulse !== undefined) vital_signs.pulse = pulse;
    if (sys !== undefined) vital_signs.blood_pressure_systolic = sys;
    if (dia !== undefined) vital_signs.blood_pressure_diastolic = dia;
    if (weight !== undefined) vital_signs.weight = weight;
    if (spo2 !== undefined) vital_signs.spo2 = spo2;

    try {
      setSaving(true);
      const consultation = await consultationsService.create({
        patient_id: patientId,
        doctor_id: user.id,
        clinic_consultation_template_id: templateId || undefined,
        chief_complaint: chiefComplaint || undefined,
        physical_exam: diagnosisNotes || undefined,
        treatment_plan: treatmentPlan || undefined,
        follow_up_instructions: followUp || undefined,
        vital_signs,
        custom_fields_values: customValues,
      });

      // Guardar diagnósticos CIE-10 (primario primero; no bloquea la consulta si falla uno)
      const ordered = [
        ...selectedDiagnoses.filter((d) => d.code === primaryDiagnosisCode),
        ...selectedDiagnoses.filter((d) => d.code !== primaryDiagnosisCode),
      ];
      for (const dx of ordered) {
        try {
          await consultationsService.addDiagnosis({
            consultation_id: consultation.id,
            icd10_code: dx.code,
            is_primary: dx.code === primaryDiagnosisCode,
          });
        } catch {
          // se continúa; el diagnóstico puede agregarse luego
        }
      }

      toast('Éxito', 'Consulta registrada correctamente', 'success');
      navigate(`/dashboard/consultations/${consultation.id}`);
    } catch (error: any) {
      toast('Error', error.response?.data?.error || 'No se pudo registrar la consulta', 'destructive');
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <div className="flex h-full items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-medical-500"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-2">
        <h1 className="text-2xl font-bold text-gray-900">Nueva consulta clínica</h1>
        <p className="text-sm text-muted-foreground">
          Registra la consulta usando la plantilla activa del consultorio.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        <Card>
          <CardHeader>
            <CardTitle>Datos generales</CardTitle>
          </CardHeader>
          <CardContent className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <label htmlFor="consultation-patient" className="text-sm font-medium">Paciente *</label>
              <Select id="consultation-patient" value={patientId} onChange={(e) => setPatientId(e.target.value)} required>
                <option value="">Seleccionar paciente</option>
                {patients.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.full_name} ({p.cedula})
                  </option>
                ))}
              </Select>
            </div>
            <div className="space-y-2">
              <label htmlFor="consultation-template" className="text-sm font-medium">Plantilla de consulta</label>
              <Select id="consultation-template" value={templateId} onChange={(e) => setTemplateId(e.target.value)}>
                <option value="">Sin plantilla</option>
                {templates.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.template_name}
                    {t.is_active ? ' (activa)' : ''}
                  </option>
                ))}
              </Select>
              {selectedTemplate?.is_active && <Badge variant="success" size="sm">Plantilla activa</Badge>}
            </div>
            <div className="space-y-2 md:col-span-2">
              <label htmlFor="chief-complaint" className="text-sm font-medium">Motivo de consulta</label>
              <textarea
                id="chief-complaint"
                className="flex min-h-[90px] w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                value={chiefComplaint}
                onChange={(e) => setChiefComplaint(e.target.value)}
                placeholder="Describe el motivo de consulta"
              />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Signos vitales</CardTitle>
          </CardHeader>
          <CardContent className="grid grid-cols-2 md:grid-cols-3 gap-4">
            <div className="space-y-2">
              <label htmlFor="vital-temp" className="text-sm font-medium">Temperatura (°C)</label>
              <Input id="vital-temp" type="number" step="0.1" value={vitals.temperature} onChange={(e) => setVitals({ ...vitals, temperature: e.target.value })} />
            </div>
            <div className="space-y-2">
              <label htmlFor="vital-pulse" className="text-sm font-medium">Pulso (lpm)</label>
              <Input id="vital-pulse" type="number" inputMode="numeric" value={vitals.pulse} onChange={(e) => setVitals({ ...vitals, pulse: e.target.value })} />
            </div>
            <div className="space-y-2">
              <label htmlFor="vital-sys" className="text-sm font-medium">PA sistólica (mmHg)</label>
              <Input id="vital-sys" type="number" inputMode="numeric" value={vitals.blood_pressure_systolic} onChange={(e) => setVitals({ ...vitals, blood_pressure_systolic: e.target.value })} />
            </div>
            <div className="space-y-2">
              <label htmlFor="vital-dia" className="text-sm font-medium">PA diastólica (mmHg)</label>
              <Input id="vital-dia" type="number" inputMode="numeric" value={vitals.blood_pressure_diastolic} onChange={(e) => setVitals({ ...vitals, blood_pressure_diastolic: e.target.value })} />
            </div>
            <div className="space-y-2">
              <label htmlFor="vital-weight" className="text-sm font-medium">Peso (kg)</label>
              <Input id="vital-weight" type="number" step="0.1" value={vitals.weight} onChange={(e) => setVitals({ ...vitals, weight: e.target.value })} />
            </div>
            <div className="space-y-2">
              <label htmlFor="vital-spo2" className="text-sm font-medium">SpO2 (%)</label>
              <Input id="vital-spo2" type="number" inputMode="numeric" value={vitals.spo2} onChange={(e) => setVitals({ ...vitals, spo2: e.target.value })} />
            </div>
          </CardContent>
        </Card>

        {selectedTemplate && (
          <Card>
            <CardHeader>
              <CardTitle>Plantilla: {selectedTemplate.template_name}</CardTitle>
            </CardHeader>
            <CardContent className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {visibleFields.length === 0 ? (
                <p className="text-sm text-muted-foreground">La plantilla no tiene campos visibles.</p>
              ) : (
                visibleFields.map((field) => (
                  <div key={field.id || field.name} className={field.type === 'textarea' ? 'md:col-span-2 space-y-2' : 'space-y-2'}>
                    <label className="text-sm font-medium">
                      {field.label} {field.required && <span className="text-red-500">*</span>}
                    </label>
                    {field.type === 'textarea' ? (
                      <textarea
                        className="flex min-h-[90px] w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                        value={String(customValues[field.name] ?? '')}
                        onChange={(e) => setCustomField(field, e.target.value)}
                        required={field.required}
                      />
                    ) : field.type === 'select' ? (
                      <Select
                        value={String(customValues[field.name] ?? '')}
                        onChange={(e) => setCustomField(field, e.target.value)}
                      >
                        <option value="">Seleccionar</option>
                        {(field.options || []).map((opt) => (
                          <option key={opt} value={opt}>{opt}</option>
                        ))}
                      </Select>
                    ) : field.type === 'checkbox' ? (
                      <label className="flex items-center gap-2 text-sm">
                        <input
                          type="checkbox"
                          checked={customValues[field.name] === true}
                          onChange={(e) => setCustomField(field, e.target.checked)}
                        />
                        {field.label}
                      </label>
                    ) : (
                      <Input
                        type={field.type === 'number' ? 'number' : field.type === 'date' ? 'date' : 'text'}
                        value={String(customValues[field.name] ?? '')}
                        onChange={(e) => setCustomField(field, e.target.value)}
                        required={field.required}
                      />
                    )}
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        )}

        <Card>
          <CardHeader>
            <CardTitle>Diagnóstico y plan</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <label htmlFor="icd10-search" className="text-sm font-medium">Diagnóstico CIE-10</label>
              <Input
                id="icd10-search"
                value={icd10Query}
                onChange={(e) => setIcd10Query(e.target.value)}
                placeholder="Buscar por código o descripción (ej. hipertensión, I10)"
              />
              {icd10Results.length > 0 && (
                <div className="border rounded-md bg-white max-h-48 overflow-auto">
                  {icd10Results.map((code) => (
                    <button
                      type="button"
                      key={code.code}
                      className="w-full text-left px-3 py-2 text-sm hover:bg-gray-50 border-b last:border-b-0"
                      onClick={() => addDiagnosis(code)}
                    >
                      <span className="font-medium">{code.code}</span>{' '}
                      <span className="text-muted-foreground">{code.description}</span>
                    </button>
                  ))}
                </div>
              )}

              {icd10Frequent.length > 0 && (
                <div className="space-y-1">
                  <p className="text-xs text-muted-foreground">Frecuentes de la especialidad:</p>
                  <div className="flex flex-wrap gap-2">
                    {icd10Frequent.map((code) => (
                      <button
                        type="button"
                        key={code.code}
                        className="px-2 py-1 text-xs rounded-md border hover:bg-gray-50"
                        onClick={() => addDiagnosis(code)}
                        title={code.description}
                      >
                        {code.code}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {selectedDiagnoses.length > 0 && (
                <div className="space-y-2">
                  <p className="text-xs text-muted-foreground">Seleccionados (marca el principal):</p>
                  <div className="space-y-2">
                    {selectedDiagnoses.map((dx) => (
                      <label key={dx.code} className="flex items-center gap-2 text-sm border rounded-md px-3 py-2">
                        <input
                          type="radio"
                          name="primary-diagnosis"
                          checked={primaryDiagnosisCode === dx.code}
                          onChange={() => setPrimaryDiagnosisCode(dx.code)}
                        />
                        <span className="font-medium">{dx.code}</span>
                        <span className="flex-1 text-muted-foreground">{dx.description}</span>
                        <button type="button" className="text-red-600 text-xs" onClick={() => removeDiagnosis(dx.code)}>
                          Quitar
                        </button>
                      </label>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className="space-y-2">
              <label htmlFor="physical-exam" className="text-sm font-medium">Hallazgos / examen físico</label>
              <textarea
                id="physical-exam"
                className="flex min-h-[90px] w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                value={diagnosisNotes}
                onChange={(e) => setDiagnosisNotes(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <label htmlFor="treatment-plan" className="text-sm font-medium">Plan de tratamiento</label>
              <textarea
                id="treatment-plan"
                className="flex min-h-[90px] w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                value={treatmentPlan}
                onChange={(e) => setTreatmentPlan(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <label htmlFor="follow-up" className="text-sm font-medium">Instrucciones de seguimiento</label>
              <textarea
                id="follow-up"
                className="flex min-h-[90px] w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                value={followUp}
                onChange={(e) => setFollowUp(e.target.value)}
              />
            </div>
          </CardContent>
        </Card>

        <ModalActions>
          <Button type="button" variant="outline" className={modalButtonClass} onClick={() => navigate('/dashboard/consultations')} disabled={saving}>
            Cancelar
          </Button>
          <Button type="submit" className={modalButtonClass} disabled={saving}>
            {saving ? 'Guardando...' : 'Guardar consulta'}
          </Button>
        </ModalActions>
      </form>
    </div>
  );
}
