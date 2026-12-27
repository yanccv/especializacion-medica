import { useEffect, useRef, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { ModalActions, modalButtonClass } from '@/components/ui/modal';
import { useToast } from '@/components/ui/toast';
import {
  WhatsAppConfigStatus,
  whatsappService,
} from '@/services/whatsapp.service';
import {
  emptyWhatsAppForm,
  validateWhatsAppForm,
  validateWhatsAppTestForm,
  WhatsAppFormValues,
  WhatsAppTestFormValues,
} from './whatsapp.form';
import '../patients/PatientFormDialog.css';

const KEEP_TOKEN_SENTINEL = '__KEEP_SAVED_WHATSAPP_TOKEN__';

const modeLabels: Record<WhatsAppConfigStatus['effective_mode'], string> = {
  live: 'Conectado a Meta (live)',
  mock: 'Simulado (mock)',
  disabled: 'Deshabilitado',
};

export function WhatsAppConfigManager() {
  const [status, setStatus] = useState<WhatsAppConfigStatus | null>(null);
  const [form, setForm] = useState<WhatsAppFormValues>(emptyWhatsAppForm());
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [testForm, setTestForm] = useState<WhatsAppTestFormValues>({ to: '', body: '' });
  const [testErrors, setTestErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [sendingTest, setSendingTest] = useState(false);
  const [lastTestId, setLastTestId] = useState('');
  const [pendingSave, setPendingSave] = useState<WhatsAppFormValues | null>(null);
  const confirmRef = useRef<HTMLDialogElement>(null);
  const { toast } = useToast();

  async function load() {
    try {
      const current = await whatsappService.getConfig();
      setStatus(current);
      setForm({
        mode: current.mode,
        apiUrl: current.api_url,
        phoneNumberId: current.phone_number_id,
        accessToken: '',
        verifyToken: '',
        defaultLanguage: current.default_language,
        isEnabled: current.is_enabled,
      });
    } catch (error: any) {
      toast('Error', error.response?.data?.error || 'No se pudo cargar la configuración de WhatsApp', 'destructive');
    }
  }

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const dialog = confirmRef.current;
    if (!dialog) return;
    if (pendingSave && !dialog.open) dialog.showModal();
    if (!pendingSave && dialog.open) dialog.close();
  }, [pendingSave]);

  function submit(values: WhatsAppFormValues) {
    const validationValues: WhatsAppFormValues = {
      ...values,
      accessToken:
        values.accessToken.trim() ||
        (status?.access_token_configured ? KEEP_TOKEN_SENTINEL : ''),
      verifyToken:
        values.verifyToken.trim() ||
        (status?.verify_token_configured ? KEEP_TOKEN_SENTINEL : ''),
    };
    const found = validateWhatsAppForm(validationValues);
    setErrors(found);
    if (Object.keys(found).length > 0) return;

    if (values.mode === 'live' && status?.effective_mode !== 'live') {
      setPendingSave(values);
      return;
    }
    void persist(values);
  }

  async function persist(values: WhatsAppFormValues) {
    try {
      setSaving(true);
      const updated = await whatsappService.updateConfig({
        ...values,
        apiUrl: values.apiUrl.trim(),
        phoneNumberId: values.phoneNumberId.trim(),
        accessToken: values.accessToken.trim(),
        verifyToken: values.verifyToken.trim(),
        defaultLanguage: values.defaultLanguage.trim(),
      });
      setStatus(updated);
      setForm((current) => ({ ...current, accessToken: '', verifyToken: '' }));
      toast('Éxito', `Configuración de WhatsApp guardada (${modeLabels[updated.effective_mode]})`, 'success');
      await load();
    } catch (error: any) {
      toast('Error', error.response?.data?.error || 'No se pudo guardar la configuración', 'destructive');
    } finally {
      setSaving(false);
    }
  }

  async function confirmLiveMode() {
    const dialog = confirmRef.current;
    const confirmed = dialog?.returnValue === 'confirm';
    if (dialog) dialog.returnValue = '';
    const values = pendingSave;
    setPendingSave(null);
    if (confirmed && values) await persist(values);
  }

  async function sendTest(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const found = validateWhatsAppTestForm(testForm);
    setTestErrors(found);
    if (Object.keys(found).length > 0) return;
    try {
      setSendingTest(true);
      const result = await whatsappService.sendTest(testForm.to.trim(), testForm.body.trim());
      setLastTestId(result.message_id);
      toast('Éxito', `Mensaje de prueba enviado en modo ${result.mode}`, 'success');
      await load();
    } catch (error: any) {
      toast('Error', error.response?.data?.error || 'No se pudo enviar el mensaje de prueba', 'destructive');
    } finally {
      setSendingTest(false);
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>WhatsApp Business API</CardTitle>
        <p className="text-sm text-muted-foreground">
          Conecte la API de Meta para enviar confirmaciones, recordatorios y avisos. Sin credenciales completas el canal opera en modo simulado.
        </p>
      </CardHeader>
      <CardContent className="space-y-5">
        {status && (
          <div className="flex flex-wrap items-center gap-3 rounded-lg border border-input bg-muted/40 p-3 text-sm">
            <span className="font-semibold">{modeLabels[status.effective_mode]}</span>
            <span className="text-xs text-muted-foreground">
              Origen: {status.source === 'database' ? 'configuración guardada' : 'variables de entorno'}
            </span>
            {status.app_secret_configured && (
              <span className="text-xs text-green-700">Firma de webhook (App Secret) activa</span>
            )}
            {status.access_token_configured && (
              <span className="text-xs text-green-700">Token guardado</span>
            )}
          </div>
        )}

        <form
          aria-labelledby="whatsapp-config-title"
          className="space-y-4 rounded-lg border border-input p-4"
          onSubmit={(e) => {
            e.preventDefault();
            submit(form);
          }}
        >
          <h3 id="whatsapp-config-title" className="text-lg font-semibold">Credenciales y proveedor</h3>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            <div className="space-y-1">
              <label htmlFor="wa-mode" className="text-sm font-medium text-gray-700">Modo *</label>
              <Select
                id="wa-mode"
                className="min-h-12"
                value={form.mode}
                onChange={(e) => setForm({ ...form, mode: e.target.value as 'mock' | 'live' })}
              >
                <option value="mock">Simulado (mock)</option>
                <option value="live">Conectado a Meta (live)</option>
              </Select>
            </div>
            <div className="space-y-1">
              <label htmlFor="wa-api-url" className="text-sm font-medium text-gray-700">URL de la API de Meta *</label>
              <Input
                id="wa-api-url"
                className="min-h-12"
                required
                value={form.apiUrl}
                onChange={(e) => setForm({ ...form, apiUrl: e.target.value })}
              />
              {errors.apiUrl && <p className="text-xs text-red-600">{errors.apiUrl}</p>}
            </div>
            <div className="space-y-1">
              <label htmlFor="wa-phone-id" className="text-sm font-medium text-gray-700">
                Phone Number ID {form.mode === 'live' ? '*' : ''}
              </label>
              <Input
                id="wa-phone-id"
                className="min-h-12"
                value={form.phoneNumberId}
                placeholder="Ej. 123456789"
                onChange={(e) => setForm({ ...form, phoneNumberId: e.target.value })}
              />
              {errors.phoneNumberId && <p className="text-xs text-red-600">{errors.phoneNumberId}</p>}
            </div>
            <div className="space-y-1">
              <label htmlFor="wa-token" className="text-sm font-medium text-gray-700">
                Access Token {form.mode === 'live' && !status?.access_token_configured ? '*' : ''}
              </label>
              <Input
                id="wa-token"
                type="password"
                className="min-h-12"
                autoComplete="off"
                value={form.accessToken}
                placeholder={status?.access_token_configured ? '•••••••• (dejar vacío para conservar)' : 'Token permanente de Meta'}
                onChange={(e) => setForm({ ...form, accessToken: e.target.value })}
              />
              {errors.accessToken && <p className="text-xs text-red-600">{errors.accessToken}</p>}
            </div>
            <div className="space-y-1">
              <label htmlFor="wa-verify-token" className="text-sm font-medium text-gray-700">
                Verify Token {form.mode === 'live' ? '*' : ''}
              </label>
              <Input
                id="wa-verify-token"
                className="min-h-12"
                value={form.verifyToken}
                placeholder={status?.verify_token_configured ? '•••••••• (dejar vacío para conservar)' : 'Token de verificación del webhook'}
                onChange={(e) => setForm({ ...form, verifyToken: e.target.value })}
              />
              {errors.verifyToken && <p className="text-xs text-red-600">{errors.verifyToken}</p>}
            </div>
            <div className="space-y-1">
              <label htmlFor="wa-language" className="text-sm font-medium text-gray-700">Idioma de plantillas *</label>
              <Input
                id="wa-language"
                className="min-h-12"
                required
                value={form.defaultLanguage}
                onChange={(e) => setForm({ ...form, defaultLanguage: e.target.value })}
              />
              {errors.defaultLanguage && <p className="text-xs text-red-600">{errors.defaultLanguage}</p>}
            </div>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <label className="flex items-center gap-2 text-sm text-gray-700">
              <input
                type="checkbox"
                className="size-4 accent-medical-600"
                checked={form.isEnabled}
                onChange={(e) => setForm({ ...form, isEnabled: e.target.checked })}
              />
              Canal habilitado
            </label>
            <Button type="submit" disabled={saving}>
              {saving ? 'Guardando...' : 'Guardar configuración'}
            </Button>
          </div>
        </form>

        <form aria-labelledby="wa-test-title" className="space-y-3 rounded-lg border border-input p-4" onSubmit={sendTest}>
          <h3 id="wa-test-title" className="text-base font-semibold">Mensaje de prueba</h3>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
            <div className="space-y-1">
              <label htmlFor="wa-test-to" className="text-sm font-medium text-gray-700">WhatsApp del destinatario *</label>
              <Input
                id="wa-test-to"
                className="min-h-12"
                placeholder="+584121234567"
                value={testForm.to}
                onChange={(e) => setTestForm({ ...testForm, to: e.target.value })}
              />
              {testErrors.to && <p className="text-xs text-red-600">{testErrors.to}</p>}
            </div>
            <div className="space-y-1 md:col-span-2">
              <label htmlFor="wa-test-body" className="text-sm font-medium text-gray-700">Mensaje *</label>
              <Input
                id="wa-test-body"
                className="min-h-12"
                placeholder="Mensaje de prueba de Medical-System"
                value={testForm.body}
                onChange={(e) => setTestForm({ ...testForm, body: e.target.value })}
              />
              {testErrors.body && <p className="text-xs text-red-600">{testErrors.body}</p>}
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <Button type="submit" variant="outline" disabled={sendingTest}>
              {sendingTest ? 'Enviando...' : 'Enviar prueba'}
            </Button>
            {lastTestId && <span className="text-xs text-muted-foreground">ID: {lastTestId}</span>}
          </div>
        </form>
      </CardContent>

      <dialog
        ref={confirmRef}
        aria-labelledby="wa-live-title"
        className="patient-dialog w-full max-w-md rounded-lg border border-border bg-background p-6 text-foreground shadow-xl"
        onClose={confirmLiveMode}
      >
        <h2 id="wa-live-title" className="text-lg font-semibold">¿Activar WhatsApp Business en modo live?</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          Los mensajes se enviarán realmente a través de la API de Meta y se registrará cada entrega en el log de notificaciones.
        </p>
        <ModalActions>
          <Button type="button" variant="outline" className={modalButtonClass} onClick={() => confirmRef.current?.close()}>
            Cancelar
          </Button>
          <Button
            type="button"
            variant="destructive"
            className={modalButtonClass}
            onClick={() => {
              if (confirmRef.current) confirmRef.current.returnValue = 'confirm';
              confirmRef.current?.close();
            }}
          >
            Activar live
          </Button>
        </ModalActions>
      </dialog>
    </Card>
  );
}
