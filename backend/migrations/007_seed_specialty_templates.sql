-- ============================================================================
-- Migración 007: Plantillas BASE del sistema por especialidad (Task 2.2)
-- Catálogo de solo lectura del cual deriva el médico su plantilla personalizable.
-- Idempotente: unique (specialty_id, template_name) + ON CONFLICT DO UPDATE.
-- ============================================================================

CREATE UNIQUE INDEX IF NOT EXISTS uq_specialty_templates_name
  ON specialty_templates (specialty_id, template_name);

INSERT INTO specialty_templates (specialty_id, template_name, fields, is_system)
SELECT s.id, 'Consulta general', $tpl$[
  {"id":"antecedentes_personales","name":"antecedentes_personales","label":"Antecedentes personales","type":"textarea","required":true,"options":[],"order":1,"visible":true},
  {"id":"antecedentes_familiares","name":"antecedentes_familiares","label":"Antecedentes familiares","type":"textarea","required":false,"options":[],"order":2,"visible":true},
  {"id":"motivo_consulta","name":"motivo_consulta","label":"Motivo de consulta","type":"textarea","required":true,"options":[],"order":3,"visible":true},
  {"id":"examen_fisico_general","name":"examen_fisico_general","label":"Examen físico general","type":"textarea","required":true,"options":[],"order":4,"visible":true},
  {"id":"diagnostico","name":"diagnostico","label":"Diagnóstico (CIE-10)","type":"text","required":true,"options":[],"order":5,"visible":true},
  {"id":"tratamiento","name":"tratamiento","label":"Tratamiento","type":"textarea","required":true,"options":[],"order":6,"visible":true},
  {"id":"reposo_medico","name":"reposo_medico","label":"Reposo médico (días)","type":"number","required":false,"options":[],"order":7,"visible":true}
]$tpl$::jsonb, TRUE
FROM specialties s WHERE s.code = 'MG'
ON CONFLICT (specialty_id, template_name) DO UPDATE SET fields = EXCLUDED.fields, is_system = TRUE;

INSERT INTO specialty_templates (specialty_id, template_name, fields, is_system)
SELECT s.id, 'Control de seguimiento', $tpl$[
  {"id":"evolucion","name":"evolucion","label":"Evolución desde la última consulta","type":"textarea","required":true,"options":[],"order":1,"visible":true},
  {"id":"cumplimiento_tratamiento","name":"cumplimiento_tratamiento","label":"Cumplimiento del tratamiento","type":"select","required":false,"options":["Adecuado","Parcial","Inadecuado"],"order":2,"visible":true},
  {"id":"examen_fisico_general","name":"examen_fisico_general","label":"Examen físico","type":"textarea","required":false,"options":[],"order":3,"visible":true},
  {"id":"diagnostico","name":"diagnostico","label":"Diagnóstico (CIE-10)","type":"text","required":true,"options":[],"order":4,"visible":true},
  {"id":"conducta","name":"conducta","label":"Conducta a seguir","type":"textarea","required":true,"options":[],"order":5,"visible":true}
]$tpl$::jsonb, TRUE
FROM specialties s WHERE s.code = 'MG'
ON CONFLICT (specialty_id, template_name) DO UPDATE SET fields = EXCLUDED.fields, is_system = TRUE;

INSERT INTO specialty_templates (specialty_id, template_name, fields, is_system)
SELECT s.id, 'Control pediátrico', $tpl$[
  {"id":"antecedentes_prenatales","name":"antecedentes_prenatales","label":"Antecedentes prenatales","type":"textarea","required":false,"options":[],"order":1,"visible":true},
  {"id":"vacunas","name":"vacunas","label":"Esquema de vacunación","type":"textarea","required":true,"options":[],"order":2,"visible":true},
  {"id":"desarrollo_psicomotor","name":"desarrollo_psicomotor","label":"Desarrollo psicomotor","type":"textarea","required":false,"options":[],"order":3,"visible":true},
  {"id":"examen_fisico_pediatrico","name":"examen_fisico_pediatrico","label":"Examen físico pediátrico","type":"textarea","required":true,"options":[],"order":4,"visible":true},
  {"id":"diagnostico","name":"diagnostico","label":"Diagnóstico (CIE-10)","type":"text","required":true,"options":[],"order":5,"visible":true},
  {"id":"conducta","name":"conducta","label":"Conducta y controles","type":"textarea","required":true,"options":[],"order":6,"visible":true}
]$tpl$::jsonb, TRUE
FROM specialties s WHERE s.code = 'PED'
ON CONFLICT (specialty_id, template_name) DO UPDATE SET fields = EXCLUDED.fields, is_system = TRUE;

INSERT INTO specialty_templates (specialty_id, template_name, fields, is_system)
SELECT s.id, 'Control ginecológico', $tpl$[
  {"id":"antecedentes_ginecologicos","name":"antecedentes_ginecologicos","label":"Antecedentes ginecológicos","type":"textarea","required":true,"options":[],"order":1,"visible":true},
  {"id":"ciclo_menstrual","name":"ciclo_menstrual","label":"Ciclo menstrual","type":"text","required":false,"options":[],"order":2,"visible":true},
  {"id":"examen_pelvico","name":"examen_pelvico","label":"Examen pélvico","type":"textarea","required":true,"options":[],"order":3,"visible":true},
  {"id":"citologia","name":"citologia","label":"Citología cervical","type":"text","required":false,"options":[],"order":4,"visible":true},
  {"id":"diagnostico","name":"diagnostico","label":"Diagnóstico (CIE-10)","type":"text","required":true,"options":[],"order":5,"visible":true},
  {"id":"conducta","name":"conducta","label":"Conducta","type":"textarea","required":true,"options":[],"order":6,"visible":true}
]$tpl$::jsonb, TRUE
FROM specialties s WHERE s.code = 'GYN'
ON CONFLICT (specialty_id, template_name) DO UPDATE SET fields = EXCLUDED.fields, is_system = TRUE;

INSERT INTO specialty_templates (specialty_id, template_name, fields, is_system)
SELECT s.id, 'Control cardiológico', $tpl$[
  {"id":"antecedentes_cardiacos","name":"antecedentes_cardiacos","label":"Antecedentes cardiovasculares","type":"textarea","required":true,"options":[],"order":1,"visible":true},
  {"id":"examen_fisico_cardiaco","name":"examen_fisico_cardiaco","label":"Examen físico cardiovascular","type":"textarea","required":true,"options":[],"order":2,"visible":true},
  {"id":"ecg","name":"ecg","label":"Electrocardiograma","type":"textarea","required":false,"options":[],"order":3,"visible":true},
  {"id":"eco_doppler","name":"eco_doppler","label":"Eco Doppler","type":"textarea","required":false,"options":[],"order":4,"visible":true},
  {"id":"diagnostico","name":"diagnostico","label":"Diagnóstico (CIE-10)","type":"text","required":true,"options":[],"order":5,"visible":true},
  {"id":"conducta","name":"conducta","label":"Conducta terapéutica","type":"textarea","required":true,"options":[],"order":6,"visible":true}
]$tpl$::jsonb, TRUE
FROM specialties s WHERE s.code = 'CAR'
ON CONFLICT (specialty_id, template_name) DO UPDATE SET fields = EXCLUDED.fields, is_system = TRUE;

INSERT INTO specialty_templates (specialty_id, template_name, fields, is_system)
SELECT s.id, 'Evaluación nutricional', $tpl$[
  {"id":"antecedentes_alimentarios","name":"antecedentes_alimentarios","label":"Antecedentes alimentarios","type":"textarea","required":true,"options":[],"order":1,"visible":true},
  {"id":"antropometria","name":"antropometria","label":"Antropometría (peso, talla, IMC)","type":"textarea","required":true,"options":[],"order":2,"visible":true},
  {"id":"habitos_alimenticios","name":"habitos_alimenticios","label":"Hábitos alimenticios","type":"textarea","required":false,"options":[],"order":3,"visible":true},
  {"id":"plan_alimenticio","name":"plan_alimenticio","label":"Plan alimenticio","type":"textarea","required":true,"options":[],"order":4,"visible":true}
]$tpl$::jsonb, TRUE
FROM specialties s WHERE s.code = 'NUT'
ON CONFLICT (specialty_id, template_name) DO UPDATE SET fields = EXCLUDED.fields, is_system = TRUE;

INSERT INTO specialty_templates (specialty_id, template_name, fields, is_system)
SELECT s.id, 'Evaluación psiquiátrica', $tpl$[
  {"id":"antecedentes_psiquiatricos","name":"antecedentes_psiquiatricos","label":"Antecedentes psiquiátricos","type":"textarea","required":true,"options":[],"order":1,"visible":true},
  {"id":"examen_mental","name":"examen_mental","label":"Examen mental","type":"textarea","required":true,"options":[],"order":2,"visible":true},
  {"id":"escala_phq9","name":"escala_phq9","label":"Escala PHQ-9","type":"number","required":false,"options":[],"order":3,"visible":true},
  {"id":"riesgo_suicida","name":"riesgo_suicida","label":"Riesgo suicida","type":"select","required":true,"options":["Bajo","Moderado","Alto"],"order":4,"visible":true},
  {"id":"diagnostico","name":"diagnostico","label":"Diagnóstico (CIE-10)","type":"text","required":true,"options":[],"order":5,"visible":true},
  {"id":"conducta","name":"conducta","label":"Conducta y seguimiento","type":"textarea","required":true,"options":[],"order":6,"visible":true}
]$tpl$::jsonb, TRUE
FROM specialties s WHERE s.code = 'PSY'
ON CONFLICT (specialty_id, template_name) DO UPDATE SET fields = EXCLUDED.fields, is_system = TRUE;

INSERT INTO specialty_templates (specialty_id, template_name, fields, is_system)
SELECT s.id, 'Evaluación dermatológica', $tpl$[
  {"id":"antecedentes_dermatologicos","name":"antecedentes_dermatologicos","label":"Antecedentes dermatológicos","type":"textarea","required":true,"options":[],"order":1,"visible":true},
  {"id":"lesion_descripcion","name":"lesion_descripcion","label":"Descripción de la lesión","type":"textarea","required":true,"options":[],"order":2,"visible":true},
  {"id":"distribucion","name":"distribucion","label":"Distribución","type":"text","required":false,"options":[],"order":3,"visible":true},
  {"id":"fototipo","name":"fototipo","label":"Fototipo","type":"select","required":false,"options":["I","II","III","IV","V","VI"],"order":4,"visible":true},
  {"id":"diagnostico","name":"diagnostico","label":"Diagnóstico (CIE-10)","type":"text","required":true,"options":[],"order":5,"visible":true},
  {"id":"tratamiento","name":"tratamiento","label":"Tratamiento","type":"textarea","required":true,"options":[],"order":6,"visible":true}
]$tpl$::jsonb, TRUE
FROM specialties s WHERE s.code = 'DER'
ON CONFLICT (specialty_id, template_name) DO UPDATE SET fields = EXCLUDED.fields, is_system = TRUE;

INSERT INTO specialty_templates (specialty_id, template_name, fields, is_system)
SELECT s.id, 'Evaluación oftalmológica', $tpl$[
  {"id":"antecedentes_oftalmologicos","name":"antecedentes_oftalmologicos","label":"Antecedentes oftalmológicos","type":"textarea","required":true,"options":[],"order":1,"visible":true},
  {"id":"agudeza_visual","name":"agudeza_visual","label":"Agudeza visual","type":"text","required":true,"options":[],"order":2,"visible":true},
  {"id":"tonometria","name":"tonometria","label":"Tonometría","type":"number","required":false,"options":[],"order":3,"visible":true},
  {"id":"fondo_de_ojo","name":"fondo_de_ojo","label":"Fondo de ojo","type":"textarea","required":false,"options":[],"order":4,"visible":true},
  {"id":"diagnostico","name":"diagnostico","label":"Diagnóstico (CIE-10)","type":"text","required":true,"options":[],"order":5,"visible":true},
  {"id":"conducta","name":"conducta","label":"Conducta","type":"textarea","required":true,"options":[],"order":6,"visible":true}
]$tpl$::jsonb, TRUE
FROM specialties s WHERE s.code = 'OFT'
ON CONFLICT (specialty_id, template_name) DO UPDATE SET fields = EXCLUDED.fields, is_system = TRUE;
