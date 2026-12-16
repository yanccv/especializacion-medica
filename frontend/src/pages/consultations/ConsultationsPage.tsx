import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { consultationsService } from '@/services/consultations.service';
import { Consultation } from '@/types';
import { formatDateTime } from '@/lib/utils';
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
  }, []);

  async function loadConsultations() {
    try {
      setLoading(true);
      const response = await consultationsService.list({ limit: 50 });
      setConsultations(response.consultations);
    } catch (error: any) {
      toast('Error', error.response?.data?.error || 'Error cargando consultas', 'destructive');
    } finally {
      setLoading(false);
    }
  }

  const filtered = consultations.filter((c) => {
    const term = search.trim().toLowerCase();
    if (!term) return true;
    return [c.patient_id, c.doctor_id, c.chief_complaint, c.treatment_plan]
      .filter(Boolean)
      .some((value) => String(value).toLowerCase().includes(term));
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
          <h1 className="text-2xl font-bold text-gray-900">Consultas Clínicas</h1>
          <p className="text-sm text-muted-foreground">Historia clínica de pacientes</p>
        </div>
        <Link to="/dashboard/consultations/new">
          <Button className="hidden md:flex">
            <Plus size={18} className="mr-2" />
            Nueva consulta
          </Button>
        </Link>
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
            {filtered.length === 0 ? (
              <TableRow>
                <TableCell colSpan={6} className="text-center py-8 text-muted-foreground">
                  No se encontraron consultas
                </TableCell>
              </TableRow>
            ) : (
              filtered.map((consultation) => (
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
                    <Link to={`/dashboard/consultations/${consultation.id}`}>
                      <Button size="sm" variant="outline">
                        Ver detalle
                      </Button>
                    </Link>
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