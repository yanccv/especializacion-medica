import {
  evaluatePrescriptionAlerts,
  PrescriptionAlertMedication,
} from './prescriptions.alerts';

describe('evaluatePrescriptionAlerts', () => {
  const ibuprofeno: PrescriptionAlertMedication = {
    medication_id: 'med-ibuprofeno',
    dcn: 'Ibuprofeno',
    brand_name: 'Advil',
  };
  const losartan: PrescriptionAlertMedication = {
    medication_id: 'med-losartan',
    dcn: 'Losartán',
    brand_name: null,
  };

  it('detecta alergia al principio activo (insensible a mayúsculas y acentos)', () => {
    const alerts = evaluatePrescriptionAlerts('ibuprofeno, penicilina', [ibuprofeno]);

    expect(alerts).toEqual([
      expect.objectContaining({
        type: 'allergy',
        severity: 'contraindicated',
        medication: 'Ibuprofeno',
      }),
    ]);
    expect(alerts[0].message).toMatch(/alerg/i);
  });

  it('detecta alergia por nombre comercial', () => {
    const alerts = evaluatePrescriptionAlerts('Advil', [ibuprofeno]);

    expect(alerts).toHaveLength(1);
    expect(alerts[0].type).toBe('allergy');
  });

  it('detecta alergia a un componente de un medicamento combinado', () => {
    const amoxicilina: PrescriptionAlertMedication = {
      medication_id: 'med-amoxi',
      dcn: 'Amoxicilina + Ácido clavulánico',
      brand_name: 'Augmentin',
    };

    const alerts = evaluatePrescriptionAlerts('amoxicilina', [amoxicilina]);

    expect(alerts).toEqual([
      expect.objectContaining({ type: 'allergy', severity: 'contraindicated' }),
    ]);
  });

  it('no genera alertas cuando no hay coincidencias', () => {
    const acetaminofen: PrescriptionAlertMedication = {
      medication_id: 'med-acetaminofen',
      dcn: 'Acetaminofén',
      brand_name: null,
    };

    expect(evaluatePrescriptionAlerts('Penicilina', [acetaminofen, losartan])).toEqual([]);
    expect(evaluatePrescriptionAlerts(null, [acetaminofen])).toEqual([]);
  });

  it('avisa de la interacción básica entre un AINE y un ARA II', () => {
    const alerts = evaluatePrescriptionAlerts('', [ibuprofeno, losartan]);

    expect(alerts).toEqual([
      expect.objectContaining({ type: 'interaction', severity: 'warning' }),
    ]);
    expect(alerts[0].message).toMatch(/renal/i);
  });

  it('no avisa de interacciones entre medicamentos sin regla conocida', () => {
    const acetaminofen: PrescriptionAlertMedication = {
      medication_id: 'med-acetaminofen',
      dcn: 'Acetaminofén',
      brand_name: null,
    };

    expect(evaluatePrescriptionAlerts('', [acetaminofen, losartan])).toEqual([]);
  });

  it('devuelve alergias antes que interacciones y sin duplicados', () => {
    const alerts = evaluatePrescriptionAlerts('Losartán', [losartan, ibuprofeno, losartan]);

    expect(alerts.map((a) => a.type)).toEqual(['allergy', 'interaction']);
  });
});
