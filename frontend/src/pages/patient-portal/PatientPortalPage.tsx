import { useCallback, useEffect, useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { formatCurrency, formatDateTime, formatDate } from '@/lib/utils';
import {
  getPortalSession,
  isPortalAuthenticated,
  patientPortalService,
  portalLogout,
  PortalAppointment,
  PortalConsentUpdate,
  PortalInvoice,
  PortalPatient,
  PortalPrescription,
  PortalProfile,
} from '@/services/patientPortal.service';

type PortalTab = 'citas' | 'recetas' | 'facturas' | 'consentimientos';

const STATUS_LABELS: Record<string, string> = {
  scheduled: 'Programada',
  confirmed: 'Confirmada',
  completed: 'Completada',
  cancelled_patient: 'Cancelada por paciente',
  cancelled_doctor: 'Cancelada por el consultorio',
  no_show: 'No asistió',
  draft: 'Borrador',
  sent_to_seniat: 'Enviada al SENIAT',
  authorized: 'Autorizada',
  paid: 'Pagada',
  partial: 'Pago parcial',
  annulled: 'Anulada',
};

const TYPE_LABELS: Record<string, string> = {
  first_visit: 'Primera consulta',
  control: 'Control',
  post_op: 'Postoperatorio',
  telemedicine: 'Teleconsulta',
  home_visit: 'Visita domiciliaria',
};

const TABS: Array<{ id: PortalTab; label: string }> = [
  { id: 'citas', label: 'Mis citas' },
  { id: 'recetas', label: 'Mis recetas' },
  { id: 'facturas', label: 'Mis facturas' },
  { id: 'consentimientos', label: 'Mis consentimientos' },
];

function asCurrency(value: string): 'VES' | 'USD' | 'COP' {
  return value === 'USD' || value === 'COP' ? value : 'VES';
}

function statusBadge(status: string) {
  const variant =
    status === 'paid' || status === 'authorized' || status === 'confirmed' || status === 'completed'
      ? 'success'
      : status === 'annulled' || status === 'cancelled_patient' || status === 'cancelled_doctor' || status === 'no_show'
        ? 'destructive'
        : status === 'partial'
          ? 'warning'
          : 'secondary';
  return <Badge variant={variant} size="sm">{STATUS_LABELS[status] || status}</Badge>;
}

function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

function PortalLogin({ onSuccess }: { onSuccess: (patient: PortalPatient) => void }) {
  const [cedulaType, setCedulaType] = useState<'V' | 'E'>('V');
  const [cedulaNumber, setCedulaNumber] = useState('');
  const [birthDate, setBirthDate] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const result = await patientPortalService.login({
        cedula_type: cedulaType,
        cedula_number: cedulaNumber,
        birth_date: birthDate,
      });
      onSuccess(result.patient);
    } catch (err: any) {
      setError(err?.response?.data?.error || 'No fue posible acceder al portal');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50 p-4">
      <Card className="w-full max-w-md">
        <CardHeader>
          <CardTitle>Mi Portal del Paciente</CardTitle>
          <CardDescription>
            Consulte sus citas, recetas y facturas con su cédula y fecha de nacimiento.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-3 gap-3">
              <div className="space-y-1">
                <label className="text-sm font-medium" htmlFor="portal-cedula-type">Tipo</label>
                <select
                  id="portal-cedula-type"
                  value={cedulaType}
                  onChange={(e) => setCedulaType(e.target.value as 'V' | 'E')}
                  className="flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                >
                  <option value="V">V</option>
                  <option value="E">E</option>
                </select>
              </div>
              <div className="col-span-2 space-y-1">
                <label className="text-sm font-medium" htmlFor="portal-cedula">Cédula</label>
                <Input
                  id="portal-cedula"
                  value={cedulaNumber}
                  onChange={(e) => setCedulaNumber(e.target.value)}
                  placeholder="12345678"
                  required
                />
              </div>
            </div>
            <div className="space-y-1">
              <label className="text-sm font-medium" htmlFor="portal-birth-date">Fecha de nacimiento</label>
              <Input
                id="portal-birth-date"
                type="date"
                value={birthDate}
                onChange={(e) => setBirthDate(e.target.value)}
                required
              />
            </div>
            {error && <p className="text-sm text-destructive" role="alert">{error}</p>}
            <Button type="submit" className="w-full" disabled={submitting}>
              {submitting ? 'Verificando...' : 'Ingresar al portal'}
            </Button>
          </form>
          <p className="mt-6 text-center text-sm text-gray-600">
            ¿Es personal del consultorio?{' '}
            <a href="/login" className="text-medical-600 font-medium underline">Iniciar sesión</a>
          </p>
        </CardContent>
      </Card>
    </div>
  );
}

export function PatientPortalPage() {
  const [session, setSession] = useState<PortalPatient | null>(() =>
    isPortalAuthenticated() ? getPortalSession() : null
  );
  const [tab, setTab] = useState<PortalTab>('citas');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [upcoming, setUpcoming] = useState<PortalAppointment[]>([]);
  const [history, setHistory] = useState<PortalAppointment[]>([]);
  const [prescriptions, setPrescriptions] = useState<PortalPrescription[]>([]);
  const [invoices, setInvoices] = useState<PortalInvoice[]>([]);
  const [profile, setProfile] = useState<PortalProfile | null>(null);
  const [consentDraft, setConsentDraft] = useState<PortalConsentUpdate>({});
  const [savingConsents, setSavingConsents] = useState(false);
  const [consentFeedback, setConsentFeedback] = useState('');

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [me, nextAppointments, pastAppointments, meds, docs] = await Promise.all([
        patientPortalService.getMe(),
        patientPortalService.getAppointments('upcoming'),
        patientPortalService.getAppointments('history'),
        patientPortalService.getPrescriptions(),
        patientPortalService.getInvoices(),
      ]);
      setProfile(me);
      setConsentDraft({ consent_whatsapp: me.consent_whatsapp, consent_marketing: me.consent_marketing });
      setUpcoming(nextAppointments);
      setHistory(pastAppointments);
      setPrescriptions(meds);
      setInvoices(docs);
    } catch (err: any) {
      setError(err?.response?.data?.error || 'No fue posible cargar la información del portal');
      if (err?.response?.status === 401) {
        setSession(null);
        portalLogout();
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (session) {
      void loadData();
    }
  }, [session, loadData]);

  if (!session) {
    return <PortalLogin onSuccess={(patient) => setSession(patient)} />;
  }

  const handleSaveConsents = async () => {
    setSavingConsents(true);
    setConsentFeedback('');
    try {
      const updated = await patientPortalService.updateConsents(consentDraft);
      setProfile(updated);
      setConsentFeedback('Sus preferencias de consentimiento fueron actualizadas.');
    } catch (err: any) {
      setConsentFeedback(err?.response?.data?.error || 'No se pudieron actualizar los consentimientos');
    } finally {
      setSavingConsents(false);
    }
  };

  const handleLogout = () => {
    portalLogout();
    setSession(null);
    setProfile(null);
    setUpcoming([]);
    setHistory([]);
    setPrescriptions([]);
    setInvoices([]);
  };

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="bg-white border-b border-gray-200">
        <div className="max-w-6xl mx-auto px-6 py-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold text-medical-600">Mi Portal</h1>
            <p className="text-sm text-gray-600">
              {profile?.full_name || session.full_name} · {session.cedula}
            </p>
          </div>
          <div className="flex items-center gap-3">
            <a href="/login" className="text-sm text-gray-600 hover:underline">Acceso médico</a>
            <Button variant="outline" size="sm" onClick={handleLogout}>Cerrar sesión</Button>
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto p-6 space-y-6">
        <nav className="flex flex-wrap gap-2" aria-label="Secciones del portal">
          {TABS.map((item) => (
            <Button
              key={item.id}
              type="button"
              variant={tab === item.id ? 'default' : 'outline'}
              size="sm"
              onClick={() => setTab(item.id)}
            >
              {item.label}
            </Button>
          ))}
        </nav>

        {loading && (
          <div className="flex justify-center py-12">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-medical-500" />
          </div>
        )}
        {error && <p className="text-sm text-destructive" role="alert">{error}</p>}

        {!loading && tab === 'citas' && (
          <div className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle>Próximas citas</CardTitle>
                <CardDescription>Consultas programadas o confirmadas</CardDescription>
              </CardHeader>
              <CardContent>
                {upcoming.length === 0 ? (
                  <p className="text-sm text-gray-500 py-4">No tiene citas próximas programadas.</p>
                ) : (
                  <div className="space-y-3">
                    {upcoming.map((apt) => (
                      <div key={apt.id} className="flex flex-col sm:flex-row sm:items-center gap-3 p-4 border rounded-lg bg-gray-50">
                        <div className="flex-1">
                          <div className="font-medium">{apt.doctor_name || 'Médico tratante'}</div>
                          <div className="text-sm text-gray-600">
                            {[apt.specialty_name, TYPE_LABELS[apt.type] || apt.type].filter(Boolean).join(' · ')}
                          </div>
                          {apt.reason && <div className="text-xs text-gray-500 mt-1">{apt.reason}</div>}
                        </div>
                        <div className="flex items-center gap-3">
                          <div className="text-right text-sm">
                            <div>{formatDateTime(apt.appointment_date)}</div>
                            <div className="text-xs text-gray-500">{apt.duration_min} min</div>
                          </div>
                          {statusBadge(apt.status)}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Historial de citas</CardTitle>
                <CardDescription>Consultas anteriores, canceladas o completadas</CardDescription>
              </CardHeader>
              <CardContent>
                {history.length === 0 ? (
                  <p className="text-sm text-gray-500 py-4">Aún no hay citas en el historial.</p>
                ) : (
                  <div className="space-y-3">
                    {history.map((apt) => (
                      <div key={apt.id} className="flex flex-col sm:flex-row sm:items-center gap-3 p-4 border rounded-lg bg-gray-50">
                        <div className="flex-1">
                          <div className="font-medium">{apt.doctor_name || 'Médico tratante'}</div>
                          <div className="text-sm text-gray-600">{apt.specialty_name || 'Consulta'}</div>
                        </div>
                        <div className="flex items-center gap-3">
                          <span className="text-sm">{formatDateTime(apt.appointment_date)}</span>
                          {statusBadge(apt.status)}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        )}

        {!loading && tab === 'recetas' && (
          <Card>
            <CardHeader>
              <CardTitle>Mis recetas</CardTitle>
              <CardDescription>Indicaciones médicas emitidas y descarga en PDF</CardDescription>
            </CardHeader>
            <CardContent>
              {prescriptions.length === 0 ? (
                <p className="text-sm text-gray-500 py-4">No tiene recetas disponibles.</p>
              ) : (
                <div className="space-y-4">
                  {prescriptions.map((rx) => (
                    <div key={rx.id} className="border rounded-lg p-4 bg-gray-50 space-y-3">
                      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                        <div>
                          <div className="font-semibold">
                            {rx.prescription_number || 'Receta médica'}
                          </div>
                          <div className="text-sm text-gray-600">
                            {formatDateTime(rx.issue_date)} · {rx.doctor_name || 'Médico tratante'}
                            {rx.prescription_type_name ? ` · ${rx.prescription_type_name}` : ''}
                          </div>
                        </div>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={async () => {
                            const blob = await patientPortalService.downloadPrescriptionPdf(rx.id);
                            downloadBlob(blob, `receta-${rx.prescription_number || rx.id}.pdf`);
                          }}
                        >
                          Descargar PDF
                        </Button>
                      </div>
                      {rx.diagnosis_summary && (
                        <p className="text-sm text-gray-700"><strong>Diagnóstico:</strong> {rx.diagnosis_summary}</p>
                      )}
                      {rx.instructions && (
                        <p className="text-sm text-gray-700"><strong>Indicaciones:</strong> {rx.instructions}</p>
                      )}
                      {rx.items.length > 0 && (
                        <ul className="text-sm text-gray-700 list-disc pl-5 space-y-1">
                          {rx.items.map((item) => (
                            <li key={item.id}>
                              <strong>{item.medication_name}</strong>
                              {[item.dosage, item.route, item.frequency, item.duration_days ? `${item.duration_days} días` : null]
                                .filter(Boolean)
                                .join(' · ')}
                              {item.instructions ? ` — ${item.instructions}` : ''}
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        )}

        {!loading && tab === 'facturas' && (
          <Card>
            <CardHeader>
              <CardTitle>Mis facturas</CardTitle>
              <CardDescription>Comprobantes electrónicos y montos en monedas configuradas</CardDescription>
            </CardHeader>
            <CardContent>
              {invoices.length === 0 ? (
                <p className="text-sm text-gray-500 py-4">No tiene facturas emitidas.</p>
              ) : (
                <div className="space-y-4">
                  {invoices.map((inv) => (
                    <div key={inv.id} className="border rounded-lg p-4 bg-gray-50 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                      <div className="space-y-1">
                        <div className="font-semibold">{inv.invoice_number}</div>
                        <div className="text-sm text-gray-600">
                          Emitida: {formatDate(inv.issue_date)} · {statusBadge(inv.status)}
                        </div>
                        <div className="text-sm font-medium">
                          Total: {formatCurrency(inv.total, asCurrency(inv.currency))}
                        </div>
                        {inv.display_amounts && inv.display_amounts.length > 1 && (
                          <div className="text-xs text-gray-600">
                            {inv.display_amounts
                              .filter((amount) => amount.currency !== inv.currency)
                              .map((amount) => `${amount.currency}: ${formatCurrency(amount.amount, asCurrency(amount.currency))}`)
                              .join(' · ')}
                          </div>
                        )}
                        {inv.balance_due > 0 && (
                          <div className="text-xs text-amber-700">
                            Saldo pendiente: {formatCurrency(inv.balance_due, asCurrency(inv.currency))}
                          </div>
                        )}
                        {inv.seniat_authorization_number && (
                          <div className="text-xs text-gray-500">
                            Autorización SENIAT: {inv.seniat_authorization_number}
                            {inv.seniat_control_code ? ` · Código de control: ${inv.seniat_control_code}` : ''}
                          </div>
                        )}
                      </div>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={async () => {
                          const blob = await patientPortalService.downloadInvoicePdf(inv.id);
                          downloadBlob(blob, `factura-${inv.invoice_number}.pdf`);
                        }}
                      >
                        Descargar PDF
                      </Button>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        )}

        {!loading && tab === 'consentimientos' && profile && (
          <Card>
            <CardHeader>
              <CardTitle>Mis consentimientos</CardTitle>
              <CardDescription>Puede modificar sus preferencias de contacto en cualquier momento</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <label className="flex items-start gap-3 text-sm">
                <input
                  type="checkbox"
                  className="mt-1"
                  checked={Boolean(consentDraft.consent_whatsapp)}
                  onChange={(e) => setConsentDraft((prev) => ({ ...prev, consent_whatsapp: e.target.checked }))}
                />
                <span>
                  <strong>Avisos y recordatorios por WhatsApp</strong>
                  <span className="block text-gray-600">
                    Autoriza el envío de confirmaciones y recordatorios de citas a su número registrado.
                  </span>
                </span>
              </label>
              <label className="flex items-start gap-3 text-sm">
                <input
                  type="checkbox"
                  className="mt-1"
                  checked={Boolean(consentDraft.consent_marketing)}
                  onChange={(e) => setConsentDraft((prev) => ({ ...prev, consent_marketing: e.target.checked }))}
                />
                <span>
                  <strong>Comunicaciones informativas</strong>
                  <span className="block text-gray-600">
                    Autoriza recibir información general del consultorio.
                  </span>
                </span>
              </label>
              <p className="text-xs text-gray-500">
                El consentimiento para el tratamiento de datos personales está registrado con su ingreso
                y solo puede modificarse solicitándolo al consultorio.
              </p>
              <Button onClick={handleSaveConsents} disabled={savingConsents}>
                {savingConsents ? 'Guardando...' : 'Guardar preferencias'}
              </Button>
              {consentFeedback && <p className="text-sm text-medical-700" role="status">{consentFeedback}</p>}
            </CardContent>
          </Card>
        )}
      </main>
    </div>
  );
}
