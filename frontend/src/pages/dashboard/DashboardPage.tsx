import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Button } from '@/components/ui/button';
import { usersService } from '@/services/users.service';
import { formatCurrency, formatDate } from '@/lib/utils';
import { User } from '@/types';
import { useToast } from '@/components/ui/toast';

export function DashboardPage() {
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const { toast } = useToast();

  useEffect(() => {
    loadUsers();
  }, []);

  async function loadUsers() {
    try {
      setLoading(true);
      const response = await usersService.list({ limit: 5 });
      setUsers(response.users);
    } catch (error: any) {
      toast('Error', error.response?.data?.error || 'Error cargando usuarios', 'destructive');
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
        <h1 className="text-2xl font-bold text-gray-900">Panel de Control</h1>
        <div className="flex gap-2">
          <Button variant="outline" size="sm">
            Ver todos los pacientes
          </Button>
          <Button size="sm">Nueva cita</Button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card>
          <CardHeader>
            <CardTitle className="text-sm font-medium">Total de pacientes</CardTitle>
            <CardDescription>Usuarios activos del sistema</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{users.length}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="text-sm font-medium">Citas hoy</CardTitle>
            <CardDescription>Consultas programadas</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-medical-600">12</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="text-sm font-medium">Facturas del mes</CardTitle>
            <CardDescription>Total emitido este mes</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{formatCurrency(45000, 'VES')}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="text-sm font-medium">Ingresos del mes</CardTitle>
            <CardDescription>Recaudación total</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{formatCurrency(45000, 'VES')}</div>
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Pacientes recientes</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Nombre</TableHead>
                    <TableHead>Cédula</TableHead>
                    <TableHead>Teléfono</TableHead>
                    <TableHead>Estado</TableHead>
                    <TableHead>Última visita</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {users.map((user) => (
                    <TableRow key={user.id}>
                      <TableCell>{user.full_name}</TableCell>
                      <TableCell>{user.cedula}</TableCell>
                      <TableCell>{user.phone || '-'}</TableCell>
                      <TableCell>
                        <Badge variant="success">Activo</Badge>
                      </TableCell>
                      <TableCell>{formatDate(user.created_at)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Acciones rápidas</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              <Button className="w-full justify-start" variant="outline">
                <span className="mr-2">📅</span> Nueva cita
              </Button>
              <Button asChild className="w-full justify-start" variant="outline">
                <Link to="/dashboard/patients?new=1">
                  <span className="mr-2">👤</span> Nuevo paciente
                </Link>
              </Button>
              <Button className="w-full justify-start" variant="outline">
                <span className="mr-2">📋</span> Nueva consulta
              </Button>
              <Button className="w-full justify-start" variant="outline">
                <span className="mr-2">🧾</span> Nueva factura
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}