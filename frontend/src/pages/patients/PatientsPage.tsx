import { useState, useEffect } from 'react';
import { patientsService } from '@/services/patients.service';
import { Patient } from '@/types';
import { formatCurrency, formatCedula } from '@/lib/utils';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Search, Plus, Edit, Trash2 } from 'lucide-react';
import { useToast } from '@/components/ui/toast';

export function PatientsPage() {
  const [patients, setPatients] = useState<Patient[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const { toast } = useToast();

  useEffect(() => {
    loadPatients();
  }, [search]);

  async function loadPatients() {
    try {
      setLoading(true);
      const response = await patientsService.list({ name: search, limit: 20 });
      setPatients(response.patients);
    } catch (error: any) {
      toast('Error', error.response?.data?.error || 'Error cargando pacientes', 'destructive');
    } finally {
      setLoading(false);
    }
  }

  async function handleDelete(id: string, name: string) {
    if (!confirm(`¿Está seguro de desactivar a ${name}?`)) return;
    try {
      await patientsService.deactivate(id);
      toast('Éxito', 'Paciente desactivado', 'success');
      loadPatients();
    } catch (error: any) {
      toast('Error', error.response?.data?.error || 'Error desactivando paciente', 'destructive');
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
          <h1 className="text-2xl font-bold text-gray-900">Pacientes</h1>
          <p className="text-sm text-muted-foreground">Gestión de historias clínicas</p>
        </div>
        <Button onClick={() => {}} className="hidden md:block">
          <Plus size={18} className="mr-2" />
          Nuevo paciente
        </Button>
      </div>

      <div className="flex gap-4">
        <div className="relative flex-1 md:w-96">
          <Search size={18} className="absolute left-3 top-3 text-muted-foreground" />
          <Input
            placeholder="Buscar por nombre o cédula..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-10"
          />
        </div>
      </div>

      <div className="overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Nombre</TableHead>
              <TableHead>Cédula</TableHead>
              <TableHead>Teléfono</TableHead>
              <TableHead>Email</TableHead>
              <TableHead>Consentimiento</TableHead>
              <TableHead>Estado</TableHead>
              <TableHead className="text-right">Acciones</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {patients.length === 0 ? (
              <TableRow>
                <TableCell colSpan={7} className="text-center py-8 text-muted-foreground">
                  No se encontraron pacientes
                </TableCell>
              </TableRow>
            ) : (
              patients.map((patient) => (
                <TableRow key={patient.id}>
                  <TableCell className="font-medium">{patient.full_name}</TableCell>
                  <TableCell>{formatCedula(patient.cedula_type, patient.cedula_number)}</TableCell>
                  <TableCell>{patient.phone || '-'}</TableCell>
                  <TableCell>{patient.email || '-'}</TableCell>
                  <TableCell>
                    {patient.consent_data_processing ? (
                      <Badge variant="success" size="sm">Sí</Badge>
                    ) : (
                      <Badge variant="secondary" size="sm">No</Badge>
                    )}
                  </TableCell>
                  <TableCell>
                    <Badge variant={patient.is_active ? 'success' : 'secondary'} size="sm">
                      {patient.is_active ? 'Activo' : 'Inactivo'}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right">
                    <Button size="sm" variant="outline" onClick={() => handleDelete(patient.id, patient.full_name)}>
                      <Trash2 size={16} />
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