import { useState, useEffect } from 'react';
import { consultationsService } from '@/services/consultations.service';
import { Consultation } from '@/types';
import { formatCurrency, formatDateTime } from '@/lib/utils';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Search, Plus } from 'lucide-react';
import { useToast } from '@/components/ui/toast';

export function ConsultationsPage() {
  const [consultations, setConsultations] = useState<Consultation[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const { toast } = useToast();

  useEffect(() => {
    loadConsultations();
  }, [search]);

  async function loadConsultations() {
    try {
      setLoading(true);
      const response = await consultationsService.list({ search, limit: 20 });
      setConsultations(response.consultations);
    } catch (error: any) {
      toast('Error', error.response?.data?.error || 'Error cargando consultas', 'destructive');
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
          <h1 className="text-2xl font-bold text-gray-900">Consultas Clínicas</h1>
          <p className="text-sm text-muted-foreground">Historia clínica de pacientes</p>
        </div>
        <Button onClick={() => {}} className="hidden md:block">
          <Plus size={18} className="mr-2" />
          Nueva consulta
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
              <TableHead>Fecha</TableHead>
              <TableHead>Signos Vitales</TableHead>
              <TableHead>Estado</TableHead>
              <TableHead className="text-right">Acciones</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {consultations.length === 0 ? (
              <TableRow>
                <TableCell colSpan={6} className="text-center py-8 text-muted-foreground">
                  No se encontraron consultas
                </TableCell>
              </TableRow>
            ) : (
              consultations.map((consultation) => (
                <TableRow key={consultation.id}>
                  <TableCell className="font-medium">{consultation.patient_id}</TableCell>
                  <TableCell>{consultation.doctor_id}</TableCell>
                  <TableCell>{formatDateTime(consultation.consultation_date)}</TableCell>
                  <TableCell>
                    {consultation.vital_signs?.temperature ? (
                      <span className="text-xs">
                        {consultation.vital_signs.temperature}°C / {consultation.vital_signs.pulse} lpm
                      </span>
                    ) : (
                      <span className="text-xs text-muted-foreground">Sin datos</span>
                    )}
                  </TableCell>
                  <TableCell>
                    <Badge
                      variant={consultation.signed ? 'success' : 'secondary'}
                      size="sm"
                    >
                      {consultation.signed ? 'Firmado' : 'Pendiente'}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right">
                    <Button size="sm" variant="outline">
                      Ver detalle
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