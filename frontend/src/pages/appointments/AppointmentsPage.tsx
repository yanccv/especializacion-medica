import { useState, useEffect } from 'react';
import { appointmentsService } from '@/services/appointments.service';
import { Appointment } from '@/types';
import { formatCurrency, formatDateTime } from '@/lib/utils';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Search, Plus } from 'lucide-react';
import { useToast } from '@/components/ui/toast';

export function AppointmentsPage() {
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const { toast } = useToast();

  useEffect(() => {
    loadAppointments();
  }, [search]);

  async function loadAppointments() {
    try {
      setLoading(true);
      const response = await appointmentsService.list({ search, limit: 20 });
      setAppointments(response.appointments);
    } catch (error: any) {
      toast('Error', error.response?.data?.error || 'Error cargando citas', 'destructive');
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
          <h1 className="text-2xl font-bold text-gray-900">Agenda de Citas</h1>
          <p className="text-sm text-muted-foreground">Gestión de citas médicas</p>
        </div>
        <Button onClick={() => {}} className="hidden md:block">
          <Plus size={18} className="mr-2" />
          Nueva cita
        </Button>
      </div>

      <div className="relative flex-1 md:w-96">
        <Search size={18} className="absolute left-3 top-3 text-muted-foreground" />
        <Input
          placeholder="Buscar por paciente o médico..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="pl-10"
        />
      </div>

      <div className="overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Paciente</TableHead>
              <TableHead>Médico</TableHead>
              <TableHead>Fecha y Hora</TableHead>
              <TableHead>Tipo</TableHead>
              <TableHead>Estado</TableHead>
              <TableHead>Monto</TableHead>
              <TableHead className="text-right">Acciones</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {appointments.length === 0 ? (
              <TableRow>
                <TableCell colSpan={7} className="text-center py-8 text-muted-foreground">
                  No se encontraron citas
                </TableCell>
              </TableRow>
            ) : (
              appointments.map((apt) => (
                <TableRow key={apt.id}>
                  <TableCell className="font-medium">{apt.patient_id}</TableCell>
                  <TableCell>{apt.doctor_id}</TableCell>
                  <TableCell>{formatDateTime(apt.appointment_date)}</TableCell>
                  <TableCell>
                    <Badge variant="secondary" size="sm">{apt.type}</Badge>
                  </TableCell>
                  <TableCell>
                    <Badge
                      variant={
                        apt.status === 'completed' ? 'success' :
                        apt.status === 'cancelled_patient' || apt.status === 'cancelled_doctor' ? 'destructive' :
                        apt.status === 'confirmed' ? 'secondary' :
                        'default'
                      }
                      size="sm"
                    >
                      {apt.status.replace('_', ' ')}
                    </Badge>
                  </TableCell>
                  <TableCell>{formatCurrency(apt.price, apt.currency)}</TableCell>
                  <TableCell className="text-right">
                    <Button size="sm" variant="outline">
                      Ver detalles
                    </Button>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}