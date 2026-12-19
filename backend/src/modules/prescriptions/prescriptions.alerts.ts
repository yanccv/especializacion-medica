/**
 * Alertas automáticas al prescribir
 * Medical-System — Consultorio Médico Especializado (Venezuela)
 *
 * Reglas básicas, deterministas y auditablemente explícitas:
 * - Alergia registrada en el paciente contra DCN o nombre comercial => contraindication.
 * - Interacciones conocidas entre principios activos => advertencia.
 */

export type PrescriptionAlertSeverity = 'contraindicated' | 'warning';
export type PrescriptionAlertType = 'allergy' | 'interaction';

export interface PrescriptionAlertMedication {
  medication_id: string;
  dcn: string;
  brand_name?: string | null;
}

export interface PrescriptionAlert {
  type: PrescriptionAlertType;
  severity: PrescriptionAlertSeverity;
  message: string;
  medication?: string;
}

interface InteractionRule {
  drugs: [string, string];
  message: string;
}

const INTERACTION_RULES: InteractionRule[] = [
  {
    drugs: ['ibuprofeno', 'losartan'],
    message: 'AINE + ARA II: mayor riesgo de deterioro renal e hipercalemia. Monitorice la función renal.',
  },
  {
    drugs: ['diclofenaco', 'losartan'],
    message: 'AINE + ARA II: mayor riesgo de deterioro renal e hipercalemia. Monitorice la función renal.',
  },
  {
    drugs: ['clonazepam', 'alprazolam'],
    message: 'Benzodiazepinas concurrentes: riesgo de sedación excesiva y depresión respiratoria.',
  },
];

function normalize(value?: string | null): string {
  return (value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

function significantTokens(value?: string | null): string[] {
  return Array.from(
    new Set(normalize(value).split(/[^a-z0-9]+/).filter((token) => token.length >= 4))
  );
}

/**
 * Evalúa alergias e interacciones para una lista de medicamentos prescritos.
 * Las alergias se devuelven primero para que el llamador pueda bloquear la emisión.
 */
export function evaluatePrescriptionAlerts(
  patientAllergies: string | null | undefined,
  medications: PrescriptionAlertMedication[]
): PrescriptionAlert[] {
  const allergyTokens = new Set(significantTokens(patientAllergies));
  const alerts: PrescriptionAlert[] = [];
  const alreadyReported = new Set<string>();
  const tokensByMedication = new Map<string, Set<string>>();

  if (allergyTokens.size > 0) {
    const reportedMedications = new Set<string>();
    for (const medication of medications) {
      if (reportedMedications.has(medication.medication_id)) continue;
      const names = [medication.dcn, medication.brand_name];
      const matches = names.some((name) => significantTokens(name).some((token) => allergyTokens.has(token)));
      if (matches) {
        reportedMedications.add(medication.medication_id);
        alerts.push({
          type: 'allergy',
          severity: 'contraindicated',
          message: `El paciente tiene registrada una alergia relacionada con ${medication.dcn}.`,
          medication: medication.dcn,
        });
      }
    }
  }

  for (const medication of medications) {
    tokensByMedication.set(
      medication.medication_id,
      new Set([...significantTokens(medication.dcn), ...significantTokens(medication.brand_name)])
    );
  }

  for (const rule of INTERACTION_RULES) {
    const firstIds = new Set(
      medications.filter((m) => tokensByMedication.get(m.medication_id)?.has(rule.drugs[0])).map((m) => m.medication_id)
    );
    const secondIds = new Set(
      medications.filter((m) => tokensByMedication.get(m.medication_id)?.has(rule.drugs[1])).map((m) => m.medication_id)
    );
    const involved = new Set([...firstIds, ...secondIds]);
    if (firstIds.size === 0 || secondIds.size === 0 || involved.size < 2) continue;

    const key = `interaction:${rule.message}`;
    if (alreadyReported.has(key)) continue;
    alreadyReported.add(key);
    alerts.push({ type: 'interaction', severity: 'warning', message: rule.message });
  }

  return alerts;
}
