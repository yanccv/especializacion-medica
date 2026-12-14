-- ============================================================================
-- Migración 006: Catálogo base de especialidades (Task 2.1)
-- Puebla `specialties` con las especialidades del consultorio venezolano y su
-- configuración asociada (spec §9.1: campos, signos vitales, CIE-10 frecuentes,
-- recetas controladas, arancel sugerido y mensajes de recordatorio).
-- Idempotente: se puede volver a ejecutar sin duplicar ni perder cambios manuales
-- de `is_active`.
-- ============================================================================

ALTER TABLE specialties
  ADD COLUMN IF NOT EXISTS config JSONB NOT NULL DEFAULT '{}'::jsonb;

COMMENT ON COLUMN specialties.config IS
  'Configuración base por especialidad: fields, vital_signs, icd10_frequent, handles_controlled, default_fee y reminder_messages.';

INSERT INTO specialties (
    code, name, description, handles_controlled_substances,
    default_duration_min, is_active, config
) VALUES
    ('MG', 'Medicina General', 'Atención médica primaria y seguimiento integral del paciente', FALSE, 30, TRUE, $cfg${
      "fields": ["antecedentes_personales", "antecedentes_familiares", "examen_fisico_general"],
      "vital_signs": ["bp_sys", "bp_dia", "pulse", "temperature", "spo2"],
      "icd10_frequent": ["Z00.00", "R51", "R50", "J06.9"],
      "handles_controlled": false,
      "default_fee": 15.00,
      "reminder_messages": {
        "confirmation": "Hola {{nombre}}, su cita de medicina general con el Dr. {{doctor}} está confirmada para el {{fecha}} a las {{hora}}.",
        "reminder_48h": "Le recordamos su cita de medicina general en 48 horas: {{fecha}} a las {{hora}}.",
        "reminder_24h": "Mañana tiene su consulta de medicina general a las {{hora}}."
      }
    }$cfg$::jsonb),

    ('PED', 'Pediatría', 'Atención integral del niño y adolescente', FALSE, 30, TRUE, $cfg${
      "fields": ["antecedentes_prenatales", "vacunas", "desarrollo_psicomotor", "examen_fisico_pediatrico"],
      "vital_signs": ["weight", "height", "temperature", "pulse"],
      "icd10_frequent": ["Z00.1", "R50", "P19.9", "J06.9"],
      "handles_controlled": false,
      "default_fee": 18.00,
      "reminder_messages": {
        "confirmation": "Hola {{nombre}}, la cita pediátrica con el Dr. {{doctor}} está confirmada para el {{fecha}} a las {{hora}}. Traiga el carnet de vacunas.",
        "reminder_48h": "Recordatorio: consulta pediátrica en 48 horas, {{fecha}} a las {{hora}}.",
        "reminder_24h": "Mañana es la consulta pediátrica a las {{hora}}."
      }
    }$cfg$::jsonb),

    ('GYN', 'Ginecología', 'Salud reproductiva y atención ginecológica', FALSE, 40, TRUE, $cfg${
      "fields": ["antecedentes_ginecologicos", "ciclo_menstrual", "examen_pelvico", "citologia"],
      "vital_signs": ["bp_sys", "bp_dia", "pulse", "weight"],
      "icd10_frequent": ["Z01.4", "N94.9", "N76.9", "R51"],
      "handles_controlled": false,
      "default_fee": 20.00,
      "reminder_messages": {
        "confirmation": "Hola {{nombre}}, su consulta ginecológica con el Dr. {{doctor}} está confirmada para el {{fecha}} a las {{hora}}.",
        "reminder_48h": "Su consulta ginecológica es en 48 horas: {{fecha}} a las {{hora}}.",
        "reminder_24h": "Mañana tiene su consulta ginecológica a las {{hora}}."
      }
    }$cfg$::jsonb),

    ('CAR', 'Cardiología', 'Diagnóstico y tratamiento de enfermedades cardiovasculares', FALSE, 45, TRUE, $cfg${
      "fields": ["antecedentes_cardiacos", "examen_fisico_cardiaco", "ecg", "eco_doppler"],
      "vital_signs": ["bp_sys", "bp_dia", "pulse", "spo2"],
      "icd10_frequent": ["I10", "I25.10", "I11.0", "I50.9"],
      "handles_controlled": false,
      "default_fee": 25.00,
      "reminder_messages": {
        "confirmation": "Hola {{nombre}}, su cita de cardiología con el Dr. {{doctor}} está confirmada para el {{fecha}} a las {{hora}}. Traiga sus electrocardiogramas previos.",
        "reminder_48h": "Le recordamos su cita de cardiología en 48 horas: {{fecha}} a las {{hora}}.",
        "reminder_24h": "Mañana tiene su consulta de cardiología a las {{hora}}. Llegue 10 minutos antes."
      }
    }$cfg$::jsonb),

    ('NUT', 'Nutrición', 'Evaluación nutricional y planes alimenticios', FALSE, 40, TRUE, $cfg${
      "fields": ["antecedentes_alimentarios", "antropometria", "habitos_alimenticios", "plan_alimenticio"],
      "vital_signs": ["weight", "height", "bmi", "waist_circumference"],
      "icd10_frequent": ["E66.9", "E63.9", "Z71.3", "E11.9"],
      "handles_controlled": false,
      "default_fee": 18.00,
      "reminder_messages": {
        "confirmation": "Hola {{nombre}}, su cita de nutrición con el Dr. {{doctor}} está confirmada para el {{fecha}} a las {{hora}}.",
        "reminder_48h": "Su consulta de nutrición es en 48 horas: {{fecha}} a las {{hora}}.",
        "reminder_24h": "Mañana tiene su consulta de nutrición a las {{hora}}."
      }
    }$cfg$::jsonb),

    ('PSY', 'Psiquiatría', 'Evaluación y tratamiento de trastornos mentales', TRUE, 60, TRUE, $cfg${
      "fields": ["antecedentes_psiquiatricos", "examen_mental", "escala_phq9", "riesgo_suicida"],
      "vital_signs": ["bp_sys", "pulse", "sleep_hours"],
      "icd10_frequent": ["F32.9", "F41.1", "F10.2", "F20.9"],
      "handles_controlled": true,
      "default_fee": 30.00,
      "reminder_messages": {
        "confirmation": "Hola {{nombre}}, su cita de psiquiatría con el Dr. {{doctor}} está confirmada para el {{fecha}} a las {{hora}}.",
        "reminder_48h": "Le recordamos su cita de psiquiatría en 48 horas: {{fecha}} a las {{hora}}.",
        "reminder_24h": "Mañana tiene su consulta de psiquiatría a las {{hora}}."
      }
    }$cfg$::jsonb),

    ('DER', 'Dermatología', 'Diagnóstico y tratamiento de afecciones de piel, pelo y uñas', FALSE, 30, TRUE, $cfg${
      "fields": ["antecedentes_dermatologicos", "lesion_descripcion", "distribucion", "fototipo"],
      "vital_signs": ["bp_sys", "pulse"],
      "icd10_frequent": ["L20.9", "L30.9", "L03.9", "B35.9"],
      "handles_controlled": false,
      "default_fee": 20.00,
      "reminder_messages": {
        "confirmation": "Hola {{nombre}}, su cita de dermatología con el Dr. {{doctor}} está confirmada para el {{fecha}} a las {{hora}}.",
        "reminder_48h": "Su consulta de dermatología es en 48 horas: {{fecha}} a las {{hora}}.",
        "reminder_24h": "Mañana tiene su consulta de dermatología a las {{hora}}."
      }
    }$cfg$::jsonb),

    ('OFT', 'Oftalmología', 'Evaluación de la visión y salud ocular', FALSE, 40, TRUE, $cfg${
      "fields": ["antecedentes_oftalmologicos", "agudeza_visual", "tonometria", "fondo_de_ojo"],
      "vital_signs": ["bp_sys", "pulse"],
      "icd10_frequent": ["H52.1", "H40.9", "H26.9", "H10.9"],
      "handles_controlled": false,
      "default_fee": 22.00,
      "reminder_messages": {
        "confirmation": "Hola {{nombre}}, su cita de oftalmología con el Dr. {{doctor}} está confirmada para el {{fecha}} a las {{hora}}.",
        "reminder_48h": "Su consulta de oftalmología es en 48 horas: {{fecha}} a las {{hora}}.",
        "reminder_24h": "Mañana tiene su consulta de oftalmología a las {{hora}}."
      }
    }$cfg$::jsonb)
ON CONFLICT (code) DO UPDATE SET
    name = EXCLUDED.name,
    description = EXCLUDED.description,
    handles_controlled_substances = EXCLUDED.handles_controlled_substances,
    default_duration_min = EXCLUDED.default_duration_min,
    config = EXCLUDED.config,
    updated_at = NOW();
