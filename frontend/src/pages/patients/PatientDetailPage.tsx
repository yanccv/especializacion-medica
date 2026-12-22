import { useState, useEffect } from 'react';
import { useParams } from 'react-router-dom';
import { patientsService } from '@/services/patients.service';
import { prescriptionsService, MedicationHistoryItem } from '@/services/prescriptions.service';
import { Patient } from '@/types';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { formatCedula, formatDate } from '@/lib/utils';

export function PatientDetailPage() {
  const { id } = useParams();
  const [patient, setPatient] = useState<Patient | null>(null);
  const [history, setHistory] = useState<MedicationHistoryItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (id) void loadPatient(id);
  }, [id]);

  async function loadPatient(id: string) {
    try {
      setLoading(true);
      const [response, medHistory] = await Promise.all([
        patientsService.getById(id),
        prescriptionsService.getMedicationHistory(id, { limit: 100 }).catch(() => ({ patient_id: id, items: [], total: 0 })),
      ]);
      setPatient(response);
      setHistory(medHistory.items || []);
    } catch (error: any) {
      console.error('Error cargando paciente:', error);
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

  if (!patient) return <div>Paciente no encontrado</div>;

  return (
    <div className="max-w-4xl mx-auto p-6 space-y-6">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div className="flex flex-col gap-2">
          <h1 className="text-2xl font-bold text-gray-900">{patient.full_name}</h1>
          <p className="text-sm text-muted-foreground">Historia clínica del paciente</p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        <Card>
          <CardHeader>
            <CardTitle>Información Personal</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center gap-2">
              <span className="text-sm text-muted-foreground">Cédula:</span>
              <span className="font-mono font-medium">{formatCedula(patient.cedula_type, patient.cedula_number)}</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-sm text-muted-foreground">Fecha de nacimiento:</span>
              <span className="font-medium">{new Date(patient.birth_date).toLocaleDateString('es-VE')}</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-sm text-muted-foreground">Género:</span>
              <span className="font-medium">{patient.gender || '-'}</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-sm text-muted-foreground">Tipo de sangre:</span>
              <span className="font-medium">{patient.blood_type || '-'}</span>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Contacto</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {patient.phone && (
              <div className="flex items-center gap-2">
                <span className="text-sm text-muted-foreground">Teléfono:</span>
                <span className="font-medium">{patient.phone}</span>
              </div>
            )}
            {patient.whatsapp && (
              <div className="flex items-center gap-2">
                <span className="text-sm text-muted-foreground">WhatsApp:</span>
                <span className="font-medium">{patient.whatsapp}</span>
              </div>
            )}
            {patient.email && (
              <div className="flex items-center gap-2">
                <span className="text-sm text-muted-foreground">Correo:</span>
                <span className="font-medium">{patient.email}</span>
              </div>
            )}
            {patient.address && (
              <div className="flex items-center gap-2">
                <span className="text-sm text-muted-foreground">Dirección:</span>
                <span className="font-medium">{patient.address}</span>
              </div>
            )}
            {patient.state && patient.city && (
              <div className="flex items-center gap-2">
                <span className="text-sm text-muted-foreground">Ubicación:</span>
                <span className="font-medium">{patient.city}, {patient.state}</span>
              </div>
            )}
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Información Médica</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center gap-2">
              <span className="text-sm text-muted-foreground">IVSS:</span>
              <span className="font-medium">{patient.ivss_number || '-'}</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-sm text-muted-foreground">Alergias:</span>
              <span className="font-medium">{patient.allergies || 'Ninguna registrada'}</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-sm text-muted-foreground">Condiciones crónicas:</span>
              <span className="font-medium">{patient.chronic_conditions || 'Ninguna registrada'}</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-sm text-muted-foreground">Medicación actual:</span>
              <span className="font-medium">{patient.current_medications || 'Ninguna'}</span>
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <CardTitle>Contacto de Emergencia</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {patient.emergency_contact_name && (
              <div className="space-y-1">
                <span className="text-sm text-muted-foreground">Nombre:</span>
                <span className="font-medium">{patient.emergency_contact_name}</span>
              </div>
            )}
            {patient.emergency_contact_phone && (
              <div className="space-y-1">
                <span className="text-sm text-muted-foreground">Teléfono:</span>
                <span className="font-medium">{patient.emergency_contact_phone}</span>
              </div>
            )}
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Consentimientos</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center gap-2">
              <span className="text-sm text-muted-foreground">Datos personales:</span>
              <Badge variant={patient.consent_data_processing ? 'success' : 'secondary'} size="sm">
                {patient.consent_data_processing ? 'Autorizado' : 'No autorizado'}
              </Badge>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-sm text-muted-foreground">Marketing:</span>
              <Badge variant={patient.consent_marketing ? 'success' : 'secondary'} size="sm">
                {patient.consent_marketing ? 'Autorizado' : 'No autorizado'}
              </Badge>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-sm text-muted-foreground">WhatsApp:</span>
              <Badge variant={patient.consent_whatsapp ? 'success' : 'secondary'} size="sm">
                {patient.consent_whatsapp ? 'Autorizado' : 'No autorizado'}
              </Badge>
            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Historial de medicación</CardTitle>
        </CardHeader>
        <CardContent>
          {history.length === 0 ? (
            <p className="text-sm text-muted-foreground">Sin medicación registrada.</p>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Fecha</TableHead>
                    <TableHead>Receta</TableHead>
                    <TableHead>Medicamento</TableHead>
                    <TableHead>Dosis / Vía / Frecuencia</TableHead>
                    <TableHead>Duración</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {history.map((item, idx) => (
                    <TableRow key={`${item.prescription_id}-${item.medication_id}-${idx}`}>
                      <TableCell>{formatDate(item.issue_date)}</TableCell>
                      <TableCell className="font-mono text-xs">{item.prescription_number || item.prescription_id.slice(0, 8)}</TableCell>
                      <TableCell>
                        <div className="font-medium">{item.medication_name}</div>
                        {item.dcn && item.dcn !== item.medication_name && (
                          <div className="text-xs text-muted-foreground">DCN: {item.dcn}</div>
                        )}
                      </TableCell>
                      <TableCell>{item.dosage} · {item.route} · {item.frequency}</TableCell>
                      <TableCell>{item.duration_days ? `${item.duration_days} día(s)` : '-'}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}