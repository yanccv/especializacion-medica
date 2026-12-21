import { useState, useEffect, useCallback } from 'react';
import { appointmentsService } from '@/services/appointments.service';
import { patientsService } from '@/services/patients.service';
import { Appointment, Patient } from '@/types';
import { formatCurrency, formatDateTime } from '@/lib/utils';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Search, Plus } from 'lucide-react';
import { useToast } from '@/components/ui/toast';
import { AppointmentFormDialog } from './AppointmentFormDialog';

const TYPE_LABELS: Record<string, string> = {
  first_visit: 'Primera vez',
  control: 'Control',
  post_op: 'Post-operatorio',
  telemedicine: 'Telemedicina',
  home_visit: 'Domicilio',
};

const STATUS_LABELS: Record<string, string> = {
  scheduled: 'Programada',
  confirmed: 'Confirmada',
  completed: 'Completada',
  cancelled_patient: 'Cancelada (paciente)',
  cancelled_doctor: 'Cancelada (médico)',
  no_show: 'No asistió',
};

export function AppointmentsPage() {
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [patientsById, setPatientsById] = useState<Record<string, Patient>>({});
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [dialogOpen, setDialogOpen] = useState(false);
  const { toast } = useToast();

  const loadAppointments = useCallback(async () => {
    try {
      setLoading(true);
      const [response, patientsRes] = await Promise.all([
        appointmentsService.list({ limit: 50 }),
        patientsService.list({ limit: 200 }).catch(() => ({ patients: [] as Patient[] })),
      ]);
      setAppointments(response.appointments);
      const map: Record<string, Patient> = {};
      for (const p of patientsRes.patients || []) map[p.id] = p;
      setPatientsById(map);
    } catch (error: any) {
      toast('Error', error.response?.data?.error || 'Error cargando citas', 'destructive');
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    void loadAppointments();
  }, [loadAppointments]);

  const filtered = appointments.filter((apt) => {
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    const patient = patientsById[apt.patient_id];
    const haystack = [
      patient?.full_name,
      patient?.cedula,
      apt.reason,
      apt.status,
      apt.type,
    ].filter(Boolean).join(' ').toLowerCase();
    return haystack.includes(q);
  });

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
        <Button type="button" onClick={() => setDialogOpen(true)}>
          <Plus size={18} className="mr-2" />
          Nueva cita
        </Button>
      </div>

      <div className="relative flex-1 md:w-96">
        <Search size={18} className="absolute left-3 top-3 text-muted-foreground" aria-hidden="true" />
        <label htmlFor="appointment-search" className="sr-only">Buscar cita</label>
        <Input
          id="appointment-search"
          placeholder="Buscar por paciente, motivo o estado..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="pl-10 min-h-12"
        />
      </div>

      <div className="overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Paciente</TableHead>
              <TableHead>Fecha y Hora</TableHead>
              <TableHead>Tipo</TableHead>
              <TableHead>Motivo</TableHead>
              <TableHead>Estado</TableHead>
              <TableHead>Monto</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filtered.length === 0 ? (
              <TableRow>
                <TableCell colSpan={6} className="text-center py-8 text-muted-foreground">
                  No se encontraron citas
                </TableCell>
              </TableRow>
            ) : (
              filtered.map((apt) => {
                const patient = patientsById[apt.patient_id];
                return (
                  <TableRow key={apt.id}>
                    <TableCell className="font-medium">
                      {patient ? `${patient.full_name} (${patient.cedula})` : apt.patient_id}
                    </TableCell>
                    <TableCell>{formatDateTime(apt.appointment_date)}</TableCell>
                    <TableCell>
                      <Badge variant="secondary" size="sm">{TYPE_LABELS[apt.type] || apt.type}</Badge>
                    </TableCell>
                    <TableCell className="max-w-[240px] truncate">{apt.reason || '-'}</TableCell>
                    <TableCell>
                      <Badge
                        variant={
                          apt.status === 'completed' ? 'success' :
                          apt.status === 'cancelled_patient' || apt.status === 'cancelled_doctor' || apt.status === 'no_show' ? 'destructive' :
                          apt.status === 'confirmed' ? 'secondary' :
                          'default'
                        }
                        size="sm"
                      >
                        {STATUS_LABELS[apt.status] || apt.status.replace(/_/g, ' ')}
                      </Badge>
                    </TableCell>
                    <TableCell>{formatCurrency(apt.price, apt.currency)}</TableCell>
                  </TableRow>
                );
              })
            )}
          </TableBody>
        </Table>
      </div>

      <AppointmentFormDialog
        open={dialogOpen}
        onClose={() => setDialogOpen(false)}
        onSaved={() => {
          setDialogOpen(false);
          void loadAppointments();
        }}
      />
    </div>
  );
}
