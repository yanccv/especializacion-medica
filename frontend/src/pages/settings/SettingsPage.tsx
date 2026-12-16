import { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useToast } from '@/components/ui/toast';
import { ClinicConfig } from '@/types';
import { TemplateEditor } from './TemplateEditor';

export function SettingsPage() {
  const [config, setConfig] = useState<ClinicConfig | null>(null);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(false);
  const [formData, setFormData] = useState<Partial<ClinicConfig>>({});
  const { toast } = useToast();

  useEffect(() => {
    loadConfig();
  }, []);

  async function loadConfig() {
    try {
      setLoading(true);
      const response = await fetch(`${import.meta.env.VITE_API_URL || 'http://localhost:3000/api/v1'}/clinic/config`);
      if (response.ok) {
        const data = await response.json();
        setConfig(data.config || data);
        setFormData({ ...(data.config || data) });
      }
    } catch (error: any) {
      toast('Error', error.response?.data?.error || 'Error cargando configuración', 'destructive');
    } finally {
      setLoading(false);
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
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div className="flex flex-col gap-2">
          <h1 className="text-2xl font-bold text-gray-900">Configuración del Consultorio</h1>
          <p className="text-sm text-muted-foreground">Gestione los datos de su consultorio</p>
        </div>
        {!editing ? (
          <Button onClick={() => setEditing(true)}>Editar configuración</Button>
        ) : (
          <>
            <Button onClick={() => { setEditing(false); setFormData(config || {}); }}>Cancelar</Button>
            <Button onClick={saveConfig} variant="default">Guardar cambios</Button>
          </>
        )}
      </div>

      {config && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          <Card>
            <CardHeader>
              <CardTitle>Información General</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <label className="text-sm font-medium text-gray-600">Nombre del consultorio</label>
                <Input
                  value={formData.name || ''}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  disabled={!editing}
                />
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium text-gray-600">RIF</label>
                <Input
                  value={formData.rif || ''}
                  onChange={(e) => setFormData({ ...formData, rif: e.target.value })}
                  disabled={!editing}
                />
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium text-gray-600">Dirección</label>
                <Input
                  value={formData.address || ''}
                  onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                  disabled={!editing}
                />
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium text-gray-600">Teléfono</label>
                <Input
                  value={formData.phone || ''}
                  onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                  disabled={!editing}
                />
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium text-gray-600">WhatsApp</label>
                <Input
                  value={formData.whatsapp || ''}
                  onChange={(e) => setFormData({ ...formData, whatsapp: e.target.value })}
                  disabled={!editing}
                />
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium text-gray-600">Correo electrónico</label>
                <Input
                  value={formData.email || ''}
                  onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                  disabled={!editing}
                />
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle>Aranceles e Impuestos</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <label className="text-sm font-medium text-gray-600">Arancel de consulta</label>
                <Input
                  type="number"
                  value={formData.consultation_fee?.toString() || ''}
                  onChange={(e) => setFormData({ ...formData, consultation_fee: parseFloat(e.target.value) || 0 })}
                  disabled={!editing}
                />
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium text-gray-600">Moneda</label>
                <select
                  value={formData.currency || 'VES'}
                  onChange={(e) => setFormData({ ...formData, currency: e.target.value as 'VES' | 'USD' | 'COP' })}
                  disabled={!editing}
                  className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-file file:border-0 file:text-transparent file:mr-2 file:py-2 file:mr-4 last:mr-0 placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <option value="VES">Bolívar Digital (Bs.)</option>
                  <option value="USD">Dólar ($)</option>
                  <option value="COP">Peso Colombiano ($)</option>
                </select>
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium text-gray-600">Tasa de IVA (%)</label>
                <Input
                  type="number"
                  step="0.01"
                  value={formData.tax_rate?.toString() || ''}
                  onChange={(e) => setFormData({ ...formData, tax_rate: parseFloat(e.target.value) || 0 })}
                  disabled={!editing}
                />
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle>Registro MPPS</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <label className="text-sm font-medium text-gray-600">Registro MPPS</label>
                <Input
                  value={formData.mpps_registration || ''}
                  onChange={(e) => setFormData({ ...formData, mpps_registration: e.target.value })}
                  disabled={!editing}
                />
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium text-gray-600">Licencia Colegio de Médicos</label>
                <Input
                  value={formData.license_number || ''}
                  onChange={(e) => setFormData({ ...formData, license_number: e.target.value })}
                  disabled={!editing}
                />
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium text-gray-600">Código Establecimiento SENIAT</label>
                <Input
                  value={formData.establishment_code || ''}
                  onChange={(e) => setFormData({ ...formData, establishment_code: e.target.value })}
                  disabled={!editing}
                />
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium text-gray-600">Punto de Emisión SENIAT</label>
                <Input
                  value={formData.point_of_sale || ''}
                  onChange={(e) => setFormData({ ...formData, point_of_sale: e.target.value })}
                  disabled={!editing}
                />
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      <TemplateEditor />
    </div>
  );

  async function saveConfig() {
    try {
      const response = await fetch(`${import.meta.env.VITE_API_URL || 'http://localhost:3000/api/v1'}/clinic/config`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${localStorage.getItem('token')}` },
        body: JSON.stringify(formData),
      });
      if (response.ok) {
        const data = await response.json();
        setConfig(data.config);
        setEditing(false);
        toast('Éxito', 'Configuración guardada', 'success');
      } else {
        const error = await response.json();
        toast('Error', error.error || 'Error guardando configuración', 'destructive');
      }
    } catch (error: any) {
      toast('Error', error.message || 'Error guardando configuración', 'destructive');
    }
  }
}