import { useCallback, useEffect, useRef, useState } from 'react';
import { usersService } from '@/services/users.service';
import api from '@/services/api';
import { User } from '@/types';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Search, Plus, Edit, Trash2 } from 'lucide-react';
import { useToast } from '@/components/ui/toast';
import { ModalActions, modalButtonClass } from '@/components/ui/modal';
import { DoctorFormDialog } from './DoctorFormDialog';

interface RoleOption { id: string; name: string; }

export function DoctorsPage() {
  const [users, setUsers] = useState<User[]>([]);
  const [roles, setRoles] = useState<RoleOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<User | null>(null);
  const [pendingDelete, setPendingDelete] = useState<User | null>(null);
  const deleteDialogRef = useRef<HTMLDialogElement>(null);
  const { toast } = useToast();

  const load = useCallback(async () => {
    try {
      setLoading(true);
      const [usersRes, rolesRes] = await Promise.all([
        usersService.list({ limit: 100 }),
        api.get('/admin/roles').catch(() => ({ data: { data: [] } })),
      ]);
      setUsers(usersRes.users);
      const roleList = (rolesRes.data?.data || []).map((r: any) => ({ id: r.id, name: r.name }));
      setRoles(roleList);
    } catch (error: any) {
      toast('Error', error.response?.data?.error || 'Error cargando médicos', 'destructive');
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => { void load(); }, [load]);
  useEffect(() => { const d = deleteDialogRef.current; if (pendingDelete && d && !d.open) d.showModal(); }, [pendingDelete]);

  async function confirmDelete() {
    const dialog = deleteDialogRef.current;
    const confirmed = dialog?.returnValue === 'confirm';
    if (dialog) dialog.returnValue = '';
    const target = pendingDelete;
    setPendingDelete(null);
    if (!confirmed || !target) return;
    try {
      await usersService.deactivate(target.id);
      toast('Éxito', 'Médico desactivado', 'success');
      await load();
    } catch (error: any) {
      toast('Error', error.response?.data?.error || 'Error desactivando médico', 'destructive');
    }
  }

  const filtered = users.filter((u) => {
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return [u.full_name, u.email, u.cedula, u.role_name].filter(Boolean).some((v) => String(v).toLowerCase().includes(q));
  });

  if (loading) return <div className="flex h-full items-center justify-center"><div className="animate-spin rounded-full h-8 w-8 border-b-2 border-medical-500"></div></div>;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div className="flex flex-col gap-2">
          <h1 className="text-2xl font-bold text-gray-900">Médicos / Usuarios</h1>
          <p className="text-sm text-muted-foreground">Registro y gestión de médicos y personal del consultorio</p>
        </div>
        <Button type="button" onClick={() => { setEditing(null); setDialogOpen(true); }}>
          <Plus size={18} className="mr-2" /> Nuevo médico
        </Button>
      </div>

      <div className="relative md:w-96">
        <Search size={18} className="absolute left-3 top-3 text-muted-foreground" aria-hidden="true" />
        <label htmlFor="doctor-search" className="sr-only">Buscar médico</label>
        <Input id="doctor-search" placeholder="Buscar por nombre, correo o cédula..." value={search} onChange={(e) => setSearch(e.target.value)} className="pl-10 min-h-12" />
      </div>

      <div className="overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Nombre</TableHead>
              <TableHead>Cédula</TableHead>
              <TableHead>Correo</TableHead>
              <TableHead>Rol</TableHead>
              <TableHead>Estado</TableHead>
              <TableHead>Acciones</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filtered.length === 0 ? (
              <TableRow><TableCell colSpan={6} className="text-center py-8 text-muted-foreground">No se encontraron usuarios</TableCell></TableRow>
            ) : filtered.map((u) => (
              <TableRow key={u.id}>
                <TableCell className="font-medium">{u.full_name}</TableCell>
                <TableCell>{u.cedula || '-'}</TableCell>
                <TableCell>{u.email}</TableCell>
                <TableCell><Badge variant="secondary" size="sm">{u.role_name}</Badge></TableCell>
                <TableCell><Badge variant={u.is_active ? 'success' : 'destructive'} size="sm">{u.is_active ? 'Activo' : 'Inactivo'}</Badge></TableCell>
                <TableCell className="flex gap-2">
                  <Button type="button" variant="ghost" size="icon" aria-label={`Editar ${u.full_name}`} onClick={() => { setEditing(u); setDialogOpen(true); }}><Edit size={16} aria-hidden="true" /></Button>
                  <Button type="button" variant="ghost" size="icon" aria-label={`Desactivar ${u.full_name}`} onClick={() => setPendingDelete(u)} disabled={!u.is_active}><Trash2 size={16} className="text-destructive" aria-hidden="true" /></Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      <DoctorFormDialog
        open={dialogOpen}
        doctor={editing}
        roles={roles}
        onClose={() => { setDialogOpen(false); setEditing(null); }}
        onSaved={() => { setDialogOpen(false); setEditing(null); void load(); }}
      />

      <dialog ref={deleteDialogRef} aria-labelledby="delete-doctor-title" className="w-full max-w-md rounded-lg border border-border bg-background p-6 text-foreground shadow-xl" onClose={confirmDelete}>
        <h1 id="delete-doctor-title" className="text-lg font-semibold">¿Desactivar usuario?</h1>
        <p className="mt-2 text-sm text-muted-foreground">Se desactivará a {pendingDelete?.full_name}.</p>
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
