import { useState, useEffect } from 'react';
import { useParams } from 'react-router-dom';
import { consultationsService } from '@/services/consultations.service';
import { Consultation } from '@/types';

interface Diagnosis {
  id: string;
  icd10_code: string;
  is_primary: boolean;
  notes?: string | null;
}
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { formatDateTime } from '@/lib/utils';
import { useToast } from '@/components/ui/toast';

export function ConsultationDetailPage() {
  const { id } = useParams();
  const [consultation, setConsultation] = useState<Consultation | null>(null);
  const [diagnoses, setDiagnoses] = useState<Diagnosis[]>([]);
  const [loading, setLoading] = useState(true);
  const { toast } = useToast();

  useEffect(() => {
    if (id) loadConsultation(id);
  }, [id]);

  async function loadConsultation(id: string) {
    try {
      setLoading(true);
      const [response, dx] = await Promise.all([
        consultationsService.getById(id),
        consultationsService.getDiagnoses(id).catch(() => []),
      ]);
      setConsultation(response);
      setDiagnoses(Array.isArray(dx) ? dx : []);
    } catch (error: any) {
      toast('Error', error.response?.data?.error || 'Error cargando consulta', 'destructive');
    } finally {
      setLoading(false);
    }
  }

  async function signConsultation() {
    if (!consultation) return;
    const hash = `HASH-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
    try {
      await consultationsService.sign(consultation.id, hash);
      setConsultation({ ...consultation, signed: true, signed_at: new Date().toISOString(), digital_signature_hash: hash });
      toast('Éxito', 'Consulta firmada digitalmente', 'success');
    } catch (error: any) {
      toast('Error', error.response?.data?.error || 'Error firmando consulta', 'destructive');
    }
  }

  if (loading) {
    return (
      <div className="flex h-full items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-medical-500"></div>
      </div>
    );
  }

  if (!consultation) return <div>Consulta no encontrada</div>;

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div className="flex flex-col gap-2">
          <h1 className="text-2xl font-bold text-gray-900">Consulta Clínica</h1>
          <p className="text-sm text-muted-foreground">Historia clínica del paciente</p>
        </div>
        <div className="flex gap-2">
          {!consultation.signed && (
            <Button onClick={signConsultation} disabled={consultation.signed}>
              Firmar digitalmente
            </Button>
          )}
          <Button variant="outline">Imprimir</Button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Historia Clínica</CardTitle>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="space-y-2">
                <label className="text-xs font-medium text-muted-foreground uppercase">Paciente</label>
                <p className="font-medium">{consultation.patient_id}</p>
              </div>
              <div className="space-y-2">
                <label className="text-xs font-medium text-muted-foreground uppercase">Médico</label>
                <p className="font-medium">{consultation.doctor_id}</p>
              </div>
              <div className="space-y-2">
                <label className="text-xs font-medium text-muted-foreground uppercase">Fecha</label>
                <p className="font-medium">{formatDateTime(consultation.consultation_date)}</p>
              </div>
              <div className="space-y-2">
                <label className="text-xs font-medium text-muted-foreground uppercase">Motivo de consulta</label>
                <p className="text-gray-700">{consultation.chief_complaint || 'No especificado'}</p>
              </div>
              <div className="space-y-2">
                <label className="text-xs font-medium text-muted-foreground uppercase">Antecedentes personales</label>
                <p className="text-gray-700">{consultation.past_medical_history || 'No especificado'}</p>
              </div>
              <div className="space-y-2">
                <label className="text-xs font-medium text-muted-foreground uppercase">Examen físico</label>
                <p className="text-gray-700">{consultation.physical_exam || 'No especificado'}</p>
              </div>
              <div className="space-y-2">
                <label className="text-xs font-medium text-muted-foreground uppercase">Diagnósticos CIE-10</label>
                {diagnoses.length === 0 ? (
                  <p className="text-gray-700">No registrados</p>
                ) : (
                  <ul className="space-y-1">
                    {diagnoses.map((dx) => (
                      <li key={dx.id || dx.icd10_code} className="text-gray-700">
                        <span className="font-medium">{dx.icd10_code}</span>
                        {dx.is_primary && <span className="ml-2 text-xs text-medical-600">(principal)</span>}
                        {dx.notes ? <span className="text-muted-foreground"> — {dx.notes}</span> : null}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
              <div className="space-y-2">
                <label className="text-xs font-medium text-muted-foreground uppercase">Plan de tratamiento</label>
                <p className="text-gray-700">{consultation.treatment_plan || 'No especificado'}</p>
              </div>
              <div className="space-y-2">
                <label className="text-xs font-medium text-muted-foreground uppercase">Instrucciones de seguimiento</label>
                <p className="text-gray-700">{consultation.follow_up_instructions || 'No especificado'}</p>
              </div>
            </div>

            <div className="space-y-2">
              <label className="text-xs font-medium text-muted-foreground uppercase">Signos vitales</label>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {consultation.vital_signs?.temperature && (
                  <div className="p-3 bg-gray-50 rounded-lg">
                    <div className="text-xs text-muted-foreground">Temperatura</div>
                    <div className="font-medium">{consultation.vital_signs.temperature}°C</div>
                  </div>
                )}
                {consultation.vital_signs?.pulse && (
                  <div className="p-3 bg-gray-50 rounded-lg">
                    <div className="text-xs text-muted-foreground">Pulso</div>
                    <div className="font-medium">{consultation.vital_signs.pulse} lpm</div>
                  </div>
                )}
                {consultation.vital_signs?.blood_pressure_systolic && (
                  <div className="p-3 bg-gray-50 rounded-lg">
                    <div className="text-xs text-muted-foreground">Presión arterial</div>
                    <div className="font-medium">{consultation.vital_signs.blood_pressure_systolic}/{consultation.vital_signs.blood_pressure_diastolic} mmHg</div>
                  </div>
                )}
                {consultation.vital_signs?.weight && (
                  <div className="p-3 bg-gray-50 rounded-lg">
                    <div className="text-xs text-muted-foreground">Peso</div>
                    <div className="font-medium">{consultation.vital_signs.weight} kg</div>
                  </div>
                )}
                {consultation.vital_signs?.spo2 && (
                  <div className="p-3 bg-gray-50 rounded-lg">
                    <div className="text-xs text-muted-foreground">SpO2</div>
                    <div className="font-medium">{consultation.vital_signs.spo2}%</div>
                  </div>
                )}
              </div>
            </div>

            {consultation.custom_fields_values && Object.keys(consultation.custom_fields_values).length > 0 && (
              <div className="space-y-2">
                <label className="text-xs font-medium text-muted-foreground uppercase">Campos de plantilla</label>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {Object.entries(consultation.custom_fields_values).map(([key, value]) => (
                    <div key={key} className="p-3 bg-gray-50 rounded-lg">
                      <div className="text-xs text-muted-foreground">{key}</div>
                      <div className="font-medium break-words">{String(value === '' || value == null ? '—' : value)}</div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {consultation.medical_leave_days > 0 && (
              <div className="bg-amber-50 border border-amber-100 rounded-lg p-4">
                <div className="flex items-center gap-2">
                  <span className="text-amber-600">📋</span>
                  <div>
                    <div className="font-medium text-amber-800">Reposo médico</div>
                    <div className="text-sm text-amber-700">{consultation.medical_leave_days} día(s)</div>
                  </div>
                </div>
                {consultation.medical_leave_start && (
                  <div className="text-xs text-amber-700 mt-1">
                    Desde: {formatDateTime(consultation.medical_leave_start)}
                  </div>
                )}
              </div>
            )}
          </CardContent>
        </Card>
        <Card className="lg:col-span-1">
          <CardHeader>
            <CardTitle>Estado</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              <div className="flex items-center gap-3">
                <Badge variant={consultation.signed ? 'success' : 'warning'} size="sm">
                  {consultation.signed ? 'Firmado' : 'Pendiente de firma'}
                </Badge>
                <Badge variant="secondary" size="sm">
                  {consultation.medical_leave_days > 0 ? `${consultation.medical_leave_days} día(s) reposo` : 'Sin reposo'}
                </Badge>
              </div>
              {consultation.signed && (
                <div className="flex items-center gap-2 text-xs text-muted-foreground">
                  <span>Firmado el:</span>
                  <span className="font-medium">{formatDateTime(consultation.signed_at || '')}</span>
                </div>
              )}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}