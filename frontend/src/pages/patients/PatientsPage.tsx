import { useCallback, useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { patientsService } from '@/services/patients.service';
import { Patient } from '@/types';
import { formatCedula } from '@/lib/utils';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Search, Plus, Edit, Trash2 } from 'lucide-react';
import { useToast } from '@/components/ui/toast';
import { ModalActions, modalButtonClass } from '@/components/ui/modal';
import { PatientFormDialog } from './PatientFormDialog';

export function PatientsPage() {
  const [patients, setPatients] = useState<Patient[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingPatient, setEditingPatient] = useState<Patient | null>(null);
  const [pendingDelete, setPendingDelete] = useState<Patient | null>(null);
  const deleteDialogRef = useRef<HTMLDialogElement>(null);
  const location = useLocation();
  const navigate = useNavigate();
  const { toast } = useToast();

  const loadPatients = useCallback(async () => {
    try {
      setLoading(true);
      const response = await patientsService.list({ name: search, limit: 20 });
      setPatients(response.patients);
    } catch (error: any) {
      toast('Error', error.response?.data?.error || 'Error cargando pacientes', 'destructive');
    } finally {
      setLoading(false);
    }
  }, [search, toast]);

  useEffect(() => {
    void loadPatients();
  }, [loadPatients]);

  useEffect(() => {
    if (new URLSearchParams(location.search).get('new') === '1') {
      setEditingPatient(null);
      setDialogOpen(true);
      navigate('/dashboard/patients', { replace: true });
    }
  }, [location.search, navigate]);

  useEffect(() => {
    const dialog = deleteDialogRef.current;
    if (pendingDelete && dialog && !dialog.open) dialog.showModal();
  }, [pendingDelete]);

  async function confirmDelete() {
    const dialog = deleteDialogRef.current;
    const confirmed = dialog?.returnValue === 'confirm';
    if (dialog) dialog.returnValue = '';
    const target = pendingDelete;
    setPendingDelete(null);
    if (!confirmed || !target) return;

    try {
      await patientsService.deactivate(target.id);
      toast('Éxito', 'Paciente desactivado', 'success');
      await loadPatients();
    } catch (error: any) {
      toast('Error', error.response?.data?.error || 'Error desactivando paciente', 'destructive');
    }
  }

  function openNew() {
    setEditingPatient(null);
    setDialogOpen(true);
  }

  function openEdit(patient: Patient) {
    setEditingPatient(patient);
    setDialogOpen(true);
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
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div className="flex flex-col gap-2">
          <h1 className="text-2xl font-bold text-gray-900">Pacientes</h1>
          <p className="text-sm text-muted-foreground">Gestión de historias clínicas</p>
        </div>
        <Button type="button" onClick={openNew}>
          <Plus size={18} className="mr-2" />
          Nuevo paciente
        </Button>
      </div>

      <search>
        <form
          role="search"
          aria-label="Buscar pacientes"
          method="get"
          className="flex gap-4"
          onSubmit={(event) => {
            event.preventDefault();
            void loadPatients();
          }}
        >
          <div className="relative flex-1 md:w-96">
            <Search size={18} className="absolute left-3 top-3 text-muted-foreground" aria-hidden="true" />
            <label htmlFor="patient-search" className="sr-only">Buscar por nombre o cédula</label>
            <Input
              id="patient-search"
              name="search"
              type="search"
              className="min-h-12 pl-10"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Buscar por nombre o cédula..."
            />
          </div>
          <Button type="submit" variant="outline">Buscar</Button>
        </form>
      </search>

      <div className="overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead scope="col">Nombre</TableHead>
              <TableHead scope="col">Cédula</TableHead>
              <TableHead scope="col">Teléfono</TableHead>
              <TableHead scope="col">Email</TableHead>
              <TableHead scope="col">Consentimiento</TableHead>
              <TableHead scope="col">Estado</TableHead>
              <TableHead scope="col" className="text-right">Acciones</TableHead>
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
                    <Badge variant={patient.consent_data_processing ? 'success' : 'secondary'} size="sm">
                      {patient.consent_data_processing ? 'Sí' : 'No'}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <Badge variant={patient.deleted_at ? 'secondary' : 'success'} size="sm">
                      {patient.deleted_at ? 'Inactivo' : 'Activo'}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="flex justify-end gap-2">
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        aria-label={`Editar a ${patient.full_name}`}
                        onClick={() => openEdit(patient)}
                      >
                        <Edit size={16} />
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        aria-label={`Desactivar a ${patient.full_name}`}
                        onClick={() => setPendingDelete(patient)}
                      >
                        <Trash2 size={16} />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      <PatientFormDialog
        open={dialogOpen}
        patient={editingPatient}
        onClose={() => {
          setDialogOpen(false);
          setEditingPatient(null);
        }}
        onSaved={() => {
          setDialogOpen(false);
          setEditingPatient(null);
          void loadPatients();
        }}
      />

      <dialog
        ref={deleteDialogRef}
        aria-labelledby="delete-patient-title"
        className="w-full max-w-md rounded-lg border border-border bg-background p-6 text-foreground shadow-xl"
        onClose={confirmDelete}
      >
        <h1 id="delete-patient-title" className="text-lg font-semibold">¿Desactivar paciente?</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Se desactivará a {pendingDelete?.full_name}. El paciente dejará de aparecer en los listados activos.
        </p>
        <form method="dialog">
          <ModalActions className="mt-6 border-t-0 pt-0">
            <Button type="submit" value="cancel" variant="outline" className={modalButtonClass} autoFocus>Cancelar</Button>
            <Button type="submit" value="confirm" variant="destructive" className={modalButtonClass}>Desactivar</Button>
          </ModalActions>
        </form>
      </dialog>
    </div>
  );
}
