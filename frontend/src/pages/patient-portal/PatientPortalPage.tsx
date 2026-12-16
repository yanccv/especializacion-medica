import { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { formatCurrency, formatDateTime } from '@/lib/utils';

export function PatientPortalPage() {
  const [loading, setLoading] = useState(true);
  const [appointments, setAppointments] = useState<any[]>([]);
  const [invoices, setInvoices] = useState<any[]>([]);

  useEffect(() => {
    // Simular carga de datos del portal del paciente
    setTimeout(() => {
      setLoading(false);
      setAppointments([
        { id: '1', date: '2026-12-20T10:00:00-04:00', doctor: 'Dr. Juan Pérez', specialty: 'Medicina General', status: 'confirmada' },
        { id: '2', date: '2027-01-15T14:30:00-04:00', doctor: 'Dra. María González', specialty: 'Cardiología', status: 'programada' },
      ]);
      setInvoices([
        { id: 'INV-001', date: '2026-12-10', total: 15.00, currency: 'VES', status: 'pagada' },
        { id: 'INV-002', date: '2026-11-25', total: 25.00, currency: 'VES', status: 'pendiente' },
      ]);
    }, 1000);
  }, []);

  if (loading) {
    return (
      <div className="flex h-screen items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-medical-500"></div>
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto p-6 space-y-8">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div className="flex flex-col gap-2">
          <h1 className="text-2xl font-bold text-gray-900">Mi Portal</h1>
          <p className="text-sm text-muted-foreground">Gestione sus citas y facturas</p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <CardTitle className="text-sm font-medium">Mis Citas</CardTitle>
            <CardDescription>Próximas consultas programadas</CardDescription>
          </CardHeader>
          <CardContent>
            {appointments.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground">
                No tiene citas programadas
              </div>
            ) : (
              <div className="space-y-4">
                {appointments.map((apt) => (
                  <div key={apt.id} className="flex items-center gap-4 p-4 border rounded-lg bg-gray-50">
                    <div className="flex-1">
                      <div className="font-medium">{apt.doctor}</div>
                      <div className="text-sm text-muted-foreground">{apt.specialty}</div>
                    </div>
                    <div className="text-right">
                      <div className="font-mono text-sm">{new Date(apt.date).toLocaleDateString('es-VE')}</div>
                      <div className="text-xs">{new Date(apt.date).toLocaleTimeString('es-VE', { hour: '2-digit', minute: '2-digit' })}</div>
                    </div>
                    <Badge
                      variant={apt.status === 'confirmada' ? 'success' : 'secondary'}
                      size="sm"
                    >
                      {apt.status}
                    </Badge>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="text-sm font-medium">Mis Facturas</CardTitle>
            <CardDescription>Comprobantes de pago y descargas</CardDescription>
          </CardHeader>
          <CardContent>
            {invoices.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground">
                No tiene facturas pendientes
              </div>
            ) : (
              <div className="space-y-4">
                {invoices.map((inv) => (
                  <div key={inv.id} className="flex items-center justify-between p-4 border rounded-lg bg-gray-50">
                    <div>
                      <div className="font-medium">{inv.id}</div>
                      <div className="text-sm text-muted-foreground">{new Date(inv.date).toLocaleDateString('es-VE')}</div>
                    </div>
                    <div className="text-right">
                      <div className="font-bold">{formatCurrency(inv.total, inv.currency)}</div>
                      <Badge variant={inv.status === 'pagada' ? 'success' : 'warning'} size="sm">
                        {inv.status}
                      </Badge>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <div className="bg-medical-50 rounded-xl p-6">
        <h3 className="text-lg font-bold text-medical-900 mb-4">Información Importante</h3>
        <ul className="space-y-3 text-sm text-medical-800">
          <li className="flex items-center gap-2">
            <span className="text-medical-600">✓</span>
            Sus recetas médicas están disponibles para descarga en el portal del paciente.
          </li>
          <li className="flex items-center gap-2">
            <span className="text-medical-600">✓</span>
            Recibirá recordatorios de sus citas 48h y 24h antes por WhatsApp y correo.
          </li>
          <li className="flex items-center gap-2">
            <span className="text-medical-600">✓</span>
            Puede descargar sus facturas electrónicas con código de control SENIAT.
          </li>
        </ul>
      </div>
    </div>
  );
}