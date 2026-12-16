-- ============================================================================
-- Migración 010: Especialidad Traumatología + plantilla base + CIE-10 frecuentes
-- Idempotente (ON CONFLICT DO UPDATE / DO NOTHING).
-- ============================================================================

INSERT INTO specialties (
    code, name, description, handles_controlled_substances,
    default_duration_min, is_active, config
) VALUES (
    'TRA', 'Traumatología', 'Diagnóstico y tratamiento de lesiones y enfermedades del sistema músculo-esquelético', FALSE, 30, TRUE, $cfg${
      "fields": ["antecedentes_traumaticos", "mecanismo_lesion", "examen_fisico_osteoarticular", "estudios_imagen"],
      "vital_signs": ["bp_sys", "bp_dia", "pulse", "temperature", "spo2"],
      "icd10_frequent": ["S93.4", "M25.5", "S52.5", "M54.5", "M79.1", "T14.9"],
      "handles_controlled": false,
      "default_fee": 25.00,
      "reminder_messages": {
        "confirmation": "Hola {{nombre}}, su cita de traumatología con el Dr. {{doctor}} está confirmada para el {{fecha}} a las {{hora}}. Traiga estudios de imagen previos si los tiene.",
        "reminder_48h": "Le recordamos su cita de traumatología en 48 horas: {{fecha}} a las {{hora}}.",
        "reminder_24h": "Mañana tiene su consulta de traumatología a las {{hora}}. Llegue 10 minutos antes."
      }
    }$cfg$::jsonb
)
ON CONFLICT (code) DO UPDATE SET
    name = EXCLUDED.name,
    description = EXCLUDED.description,
    handles_controlled_substances = EXCLUDED.handles_controlled_substances,
    default_duration_min = EXCLUDED.default_duration_min,
    config = EXCLUDED.config,
    updated_at = NOW();

-- Plantilla base del sistema para Traumatología
INSERT INTO specialty_templates (specialty_id, template_name, fields, is_system)
SELECT s.id, 'Evaluación traumatológica', $tpl$[
  {"id":"antecedentes_traumaticos","name":"antecedentes_traumaticos","label":"Antecedentes traumáticos/ortopédicos","type":"textarea","required":true,"options":[],"order":1,"visible":true},
  {"id":"mecanismo_lesion","name":"mecanismo_lesion","label":"Mecanismo de lesión / motivo","type":"textarea","required":true,"options":[],"order":2,"visible":true},
  {"id":"examen_fisico_osteoarticular","name":"examen_fisico_osteoarticular","label":"Examen físico osteoarticular","type":"textarea","required":true,"options":[],"order":3,"visible":true},
  {"id":"estudios_imagen","name":"estudios_imagen","label":"Estudios de imagen (Rx/TAC/RM)","type":"textarea","required":false,"options":[],"order":4,"visible":true},
  {"id":"diagnostico","name":"diagnostico","label":"Diagnóstico (CIE-10)","type":"text","required":true,"options":[],"order":5,"visible":true},
  {"id":"plan_tratamiento","name":"plan_tratamiento","label":"Plan de tratamiento / indicaciones","type":"textarea","required":true,"options":[],"order":6,"visible":true},
  {"id":"reposo_inmovilizacion","name":"reposo_inmovilizacion","label":"Reposo / inmovilización (días)","type":"number","required":false,"options":[],"order":7,"visible":true}
]$tpl$::jsonb, TRUE
FROM specialties s WHERE s.code = 'TRA'
ON CONFLICT (specialty_id, template_name) DO UPDATE SET fields = EXCLUDED.fields, is_system = TRUE;

-- CIE-10 frecuentes de traumatología (complementa 009)
INSERT INTO icd10_codes (code, description, chapter, is_active) VALUES
  ('S93.4', 'Esguince y torcedura del tobillo', 'Traumatismos, envenenamientos y otras consecuencias de causas externas', TRUE),
  ('M25.5', 'Dolor en articulación', 'Enfermedades del sistema osteomuscular y del tejido conectivo', TRUE),
  ('S52.5', 'Fractura del extremo distal del radio', 'Traumatismos, envenenamientos y otras consecuencias de causas externas', TRUE),
  ('M79.1', 'Mialgia', 'Enfermedades del sistema osteomuscular y del tejido conectivo', TRUE),
  ('T14.9', 'Traumatismo no especificado', 'Traumatismos, envenenamientos y otras consecuencias de causas externas', TRUE),
  ('M23.9', 'Trastorno interno de la rodilla, no especificado', 'Enfermedades del sistema osteomuscular y del tejido conectivo', TRUE),
  ('S62.6', 'Fractura de otro dedo de la mano y de los no especificados', 'Traumatismos, envenenamientos y otras consecuencias de causas externas', TRUE),
  ('M17.9', 'Gonartrosis no especificada', 'Enfermedades del sistema osteomuscular y del tejido conectivo', TRUE)
ON CONFLICT (code) DO UPDATE SET
  description = EXCLUDED.description,
  chapter = EXCLUDED.chapter,
  is_active = EXCLUDED.is_active;
