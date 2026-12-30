import { useEffect, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { useToast } from '@/components/ui/toast';
import { ClinicConfig } from '@/types';
import { TemplateEditor } from './TemplateEditor';
import { clinicService } from '@/services/clinic.service';
import { specialtiesService, Specialty } from '@/services/specialties.service';
import { MedicationsManager } from './MedicationsManager';
import { TaxRatesManager } from './TaxRatesManager';
import { WhatsAppConfigManager } from './WhatsAppConfigManager';
import { CurrencyRatesManager } from './CurrencyRatesManager';
import { ReminderTemplatesManager } from './ReminderTemplatesManager';

export function SettingsPage() {
  const [config, setConfig] = useState<ClinicConfig | null>(null);
  const [specialties, setSpecialties] = useState<Specialty[]>([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(false);
  const [formData, setFormData] = useState<Partial<ClinicConfig>>({});
  const [newSpec, setNewSpec] = useState({ code: '', name: '', default_fee: '', handles_controlled: false });
  const [savingSpec, setSavingSpec] = useState(false);
  const { toast } = useToast();

  useEffect(() => {
    loadConfig();
  }, []);

  async function loadConfig() {
    try {
      setLoading(true);
      const [cfg, specs] = await Promise.all([
        clinicService.getActive().catch(() => null),
        specialtiesService.list(true).catch(() => [] as Specialty[]),
      ]);
      setSpecialties(specs);
      if (cfg) {
        setConfig(cfg);
        setFormData({ ...cfg });
      } else {
        setConfig(null);
        setFormData({ currency: 'VES', tax_rate: 16, consultation_fee: 0 });
      }
    } catch (error: any) {
      toast('Error', error.response?.data?.error || 'Error cargando configuración', 'destructive');
    } finally {
      setLoading(false);
    }
  }

  async function createSpecialty() {
    if (!newSpec.code.trim() || !newSpec.name.trim()) {
      toast('Error', 'Código y nombre son requeridos', 'destructive');
      return;
    }
    try {
      setSavingSpec(true);
      const created = await specialtiesService.create({
        code: newSpec.code.trim().toUpperCase(),
        name: newSpec.name.trim(),
        handles_controlled_substances: newSpec.handles_controlled,
        config: { default_fee: parseFloat(newSpec.default_fee) || 0, handles_controlled: newSpec.handles_controlled },
      });
      setSpecialties((prev) => [...prev.filter((s) => s.id !== created.id), created].sort((a,b)=>a.name.localeCompare(b.name)));
      setNewSpec({ code: '', name: '', default_fee: '', handles_controlled: false });
      toast('Éxito', 'Especialidad creada', 'success');
    } catch (error: any) {
      toast('Error', error.response?.data?.error || 'No se pudo crear la especialidad', 'destructive');
    } finally {
      setSavingSpec(false);
    }
  }

  function handleSpecialtyChange(specialtyId: string) {
    const selected = specialties.find((s) => s.id === specialtyId);
    const defaultFee = Number((selected?.config as any)?.default_fee ?? 0);
    setFormData((prev) => ({
      ...prev,
      specialty_id: specialtyId || undefined,
      // Aplica arancel por defecto de la especialidad (editable por el médico)
      consultation_fee: specialtyId && defaultFee > 0 ? defaultFee : prev.consultation_fee,
    }));
  }

  async function saveConfig() {
    try {
      let saved: ClinicConfig;
      if (config?.id) {
        saved = await clinicService.update(config.id, formData);
      } else {
        // crear configuración mínima
        saved = await clinicService.create({
          name: formData.name || '',
          rif: formData.rif || '',
          address: formData.address || '',
          currency: (formData.currency as any) || 'VES',
          tax_rate: formData.tax_rate ?? 16,
          consultation_fee: formData.consultation_fee ?? 0,
          ...formData,
        });
      }
      setConfig(saved);
      setFormData({ ...saved });
      setEditing(false);
      toast('Éxito', 'Configuración guardada', 'success');
    } catch (error: any) {
      toast('Error', error.response?.data?.error || error.message || 'Error guardando configuración', 'destructive');
    }
  }

  if (loading) {
    return <div className="p-8 text-center text-muted-foreground">Cargando configuración...</div>;
  }

  const selectedSpecialty = specialties.find((s) => s.id === (formData.specialty_id || config?.specialty_id));

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Configuración</h1>
          <p className="text-muted-foreground">Ajustes del consultorio</p>
        </div>
        <div className="flex gap-2">
          {editing ? (
            <>
              <Button variant="outline" onClick={() => { setEditing(false); if (config) setFormData({ ...config }); }}>Cancelar</Button>
              <Button onClick={saveConfig}>Guardar cambios</Button>
            </>
          ) : (
            <Button onClick={() => setEditing(true)}>{config ? 'Editar' : 'Configurar'}</Button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        <Card>
          <CardHeader>
            <CardTitle>Información General</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <label className="text-sm font-medium text-gray-600">Nombre del consultorio</label>
              <Input value={formData.name || ''} onChange={(e) => setFormData({ ...formData, name: e.target.value })} disabled={!editing} />
            </div>
            <div className="space-y-2">
              <label className="text-sm font-medium text-gray-600">RIF</label>
              <Input value={formData.rif || ''} onChange={(e) => setFormData({ ...formData, rif: e.target.value })} disabled={!editing} placeholder="J-00000000-0" />
            </div>
            <div className="space-y-2">
              <label className="text-sm font-medium text-gray-600">Dirección</label>
              <Input value={formData.address || ''} onChange={(e) => setFormData({ ...formData, address: e.target.value })} disabled={!editing} />
            </div>
            <div className="space-y-2">
              <label className="text-sm font-medium text-gray-600">Ciudad</label>
              <Input value={formData.city || ''} onChange={(e) => setFormData({ ...formData, city: e.target.value })} disabled={!editing} />
            </div>
            <div className="space-y-2">
              <label className="text-sm font-medium text-gray-600">Estado</label>
              <Input value={formData.state || ''} onChange={(e) => setFormData({ ...formData, state: e.target.value })} disabled={!editing} />
            </div>
            <div className="space-y-2">
              <label className="text-sm font-medium text-gray-600">Teléfono</label>
              <Input value={formData.phone || ''} onChange={(e) => setFormData({ ...formData, phone: e.target.value })} disabled={!editing} />
            </div>
            <div className="space-y-2">
              <label className="text-sm font-medium text-gray-600">WhatsApp</label>
              <Input value={formData.whatsapp || ''} onChange={(e) => setFormData({ ...formData, whatsapp: e.target.value })} disabled={!editing} />
            </div>
            <div className="space-y-2">
              <label className="text-sm font-medium text-gray-600">Correo electrónico</label>
              <Input value={formData.email || ''} onChange={(e) => setFormData({ ...formData, email: e.target.value })} disabled={!editing} />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Especialidad y Arancel</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <label htmlFor="clinic-specialty" className="text-sm font-medium text-gray-600">Especialidad</label>
              <Select id="clinic-specialty" value={formData.specialty_id || ''} onChange={(e) => handleSpecialtyChange(e.target.value)} disabled={!editing}>
                <option value="">Seleccionar especialidad</option>
                {specialties.map((s) => (
                  <option key={s.id} value={s.id}>{s.name}</option>
                ))}
              </Select>
              <p className="text-xs text-muted-foreground">
                Al elegir una especialidad se sugiere su arancel por defecto (puedes ajustarlo).
                {selectedSpecialty?.config?.default_fee ? ` Sugerido: ${selectedSpecialty.config.default_fee}` : ''}
              </p>
              {selectedSpecialty && (
                <p className="text-xs text-muted-foreground">
                  Recetas permitidas: {(
                    ((selectedSpecialty.config?.allowed_prescription_types as string[] | undefined) ||
                      (((selectedSpecialty.config as any)?.handles_controlled ?? (selectedSpecialty as any).handles_controlled_substances)
                        ? ['COMMON', 'NARCOTIC', 'PSYCHOTROPIC']
                        : ['COMMON']))
                  ).map((t: string) => (({ COMMON: 'Común', NARCOTIC: 'Estupefacientes', PSYCHOTROPIC: 'Psicotrópicos' } as Record<string, string>)[t] || t)).join(', ')}
                </p>
              )}
            </div>
            <div className="space-y-2">
              <label className="text-sm font-medium text-gray-600">Arancel de consulta</label>
              <Input type="number" value={formData.consultation_fee?.toString() || ''} onChange={(e) => setFormData({ ...formData, consultation_fee: parseFloat(e.target.value) || 0 })} disabled={!editing} />
            </div>
            <div className="space-y-2">
              <label className="text-sm font-medium text-gray-600">Moneda</label>
              <select
                value={formData.currency || 'VES'}
                onChange={(e) => {
                  const currency = e.target.value as 'VES' | 'USD' | 'COP';
                  const current = formData.invoice_currencies?.length
                    ? formData.invoice_currencies
                    : [formData.currency || 'VES'];
                  setFormData({
                    ...formData,
                    currency,
                    invoice_currencies: current.includes(currency) ? current : [...current, currency],
                  });
                }}
                disabled={!editing}
                className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <option value="VES">Bolívar Digital (Bs.)</option>
                <option value="USD">Dólar ($)</option>
                <option value="COP">Peso Colombiano ($)</option>
              </select>
            </div>
            <div className="space-y-2 md:col-span-2">
              <label className="text-sm font-medium text-gray-600">Monedas en la factura física</label>
              <div className="flex flex-wrap gap-4">
                {(['VES', 'USD', 'COP'] as const).map((currency) => {
                  const selected = formData.invoice_currencies?.length
                    ? formData.invoice_currencies.includes(currency)
                    : (formData.currency || 'VES') === currency;
                  return (
                    <label key={currency} className="flex items-center gap-2 text-sm text-gray-700">
                      <input
                        type="checkbox"
                        checked={selected}
                        disabled={!editing || (selected && currency === formData.currency)}
                        onChange={(e) => {
                          const current = formData.invoice_currencies?.length
                            ? formData.invoice_currencies
                            : [formData.currency || 'VES'];
                          const next = e.target.checked
                            ? [...current, currency]
                            : current.filter((c) => c !== currency);
                          setFormData({ ...formData, invoice_currencies: next });
                        }}
                      />
                      {currency === 'VES' ? 'VES (Bolívar Digital)' : currency === 'USD' ? 'USD (Dólar)' : 'COP (Peso Colombiano)'}
                    </label>
                  );
                })}
              </div>
              <p className="text-xs text-muted-foreground">
                El total de todas las facturas y el PDF se mostrarán en estas monedas usando las tasas vigentes configuradas abajo.
                La moneda principal siempre aparece.
              </p>
            </div>
            <div className="space-y-2">
              <label className="text-sm font-medium text-gray-600">Tasa de IVA (%)</label>
              <Input type="number" step="0.01" value={formData.tax_rate?.toString() || ''} onChange={(e) => setFormData({ ...formData, tax_rate: parseFloat(e.target.value) || 0 })} disabled={!editing} />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Registro y SENIAT</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <label className="text-sm font-medium text-gray-600">Registro MPPS</label>
              <Input value={formData.mpps_registration || ''} onChange={(e) => setFormData({ ...formData, mpps_registration: e.target.value })} disabled={!editing} />
            </div>
            <div className="space-y-2">
              <label className="text-sm font-medium text-gray-600">Licencia Colegio de Médicos</label>
              <Input value={formData.license_number || ''} onChange={(e) => setFormData({ ...formData, license_number: e.target.value })} disabled={!editing} />
            </div>
            <div className="space-y-2">
              <label className="text-sm font-medium text-gray-600">Código Establecimiento SENIAT</label>
              <Input value={formData.establishment_code || ''} onChange={(e) => setFormData({ ...formData, establishment_code: e.target.value })} disabled={!editing} />
            </div>
            <div className="space-y-2">
              <label className="text-sm font-medium text-gray-600">Punto de Emisión SENIAT</label>
              <Input value={formData.point_of_sale || ''} onChange={(e) => setFormData({ ...formData, point_of_sale: e.target.value })} disabled={!editing} />
            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Catálogo de especialidades</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <p className="text-sm text-muted-foreground">Crea nuevas especialidades para usarlas en la configuración del consultorio y en plantillas.</p>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-3 items-end">
            <div className="space-y-1">
              <label className="text-sm font-medium text-gray-600">Código</label>
              <Input value={newSpec.code} onChange={(e) => setNewSpec({ ...newSpec, code: e.target.value.toUpperCase() })} placeholder="TRA" />
            </div>
            <div className="space-y-1">
              <label className="text-sm font-medium text-gray-600">Nombre</label>
              <Input value={newSpec.name} onChange={(e) => setNewSpec({ ...newSpec, name: e.target.value })} placeholder="Traumatología" />
            </div>
            <div className="space-y-1">
              <label className="text-sm font-medium text-gray-600">Arancel por defecto</label>
              <Input type="number" value={newSpec.default_fee} onChange={(e) => setNewSpec({ ...newSpec, default_fee: e.target.value })} placeholder="25" />
            </div>
            <div className="space-y-2">
              <label className="flex items-center gap-2 text-sm text-gray-700">
                <input type="checkbox" checked={newSpec.handles_controlled} onChange={(e) => setNewSpec({ ...newSpec, handles_controlled: e.target.checked })} />
                Maneja controlados
              </label>
              <Button type="button" onClick={createSpecialty} disabled={savingSpec}>{savingSpec ? 'Guardando...' : 'Agregar especialidad'}</Button>
            </div>
          </div>
          {specialties.length > 0 && (
            <div className="text-xs text-muted-foreground">
              Registradas: {specialties.map((s) => `${s.code} - ${s.name}`).join(' · ')}
            </div>
          )}
        </CardContent>
      </Card>

      <CurrencyRatesManager />

      <ReminderTemplatesManager />

      <TaxRatesManager />

      <WhatsAppConfigManager />

      <MedicationsManager />

      <TemplateEditor />
    </div>
  );
}
