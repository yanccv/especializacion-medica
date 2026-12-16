-- ============================================================================
-- Migración 009: Semilla mínima de códigos CIE-10 (Task 2.6)
-- Códigos frecuentes por especialidad + base común para consulta ambulatoria.
-- Idempotente (ON CONFLICT DO UPDATE).
-- ============================================================================

INSERT INTO icd10_codes (code, description, chapter, is_active) VALUES
  -- Medicina General / frecuentes transversales
  ('Z00.00', 'Examen médico general de adulto sin hallazgos anormales', 'Factores que influyen en el estado de salud', TRUE),
  ('Z00.01', 'Examen médico general de adulto con hallazgos anormales', 'Factores que influyen en el estado de salud', TRUE),
  ('Z00.1', 'Examen de salud infantil de rutina', 'Factores que influyen en el estado de salud', TRUE),
  ('R51', 'Cefalea', 'Síntomas y signos generales', TRUE),
  ('R50', 'Fiebre de otro origen y de origen desconocido', 'Síntomas y signos generales', TRUE),
  ('R50.9', 'Fiebre no especificada', 'Síntomas y signos generales', TRUE),
  ('J06.9', 'Infección aguda de las vías respiratorias superiores no especificada', 'Enfermedades del sistema respiratorio', TRUE),
  ('J00', 'Rinofaringitis aguda (resfriado común)', 'Enfermedades del sistema respiratorio', TRUE),
  ('J02.9', 'Faringitis aguda no especificada', 'Enfermedades del sistema respiratorio', TRUE),
  ('A09', 'Diarrea y gastroenteritis de presunto origen infeccioso', 'Enfermedades infecciosas', TRUE),
  ('A09.9', 'Gastroenteritis y colitis no especificadas', 'Enfermedades infecciosas', TRUE),
  ('K21.9', 'Enfermedad del reflujo gastroesofágico sin esofagitis', 'Enfermedades del sistema digestivo', TRUE),
  ('M54.5', 'Lumbago no especificado', 'Enfermedades del sistema osteomuscular', TRUE),

  -- Pediatría
  ('P19.9', 'Sufrimiento fetal no especificado', 'Ciertas afecciones originadas en el período perinatal', TRUE),
  ('J45.909', 'Asma no especificada, no complicada', 'Enfermedades del sistema respiratorio', TRUE),

  -- Ginecología
  ('Z01.4', 'Examen ginecológico general de rutina', 'Factores que influyen en el estado de salud', TRUE),
  ('N94.6', 'Dismenorrea no especificada', 'Enfermedades del sistema genitourinario', TRUE),
  ('N94.9', 'Afección no especificada de los órganos genitales femeninos y del ciclo menstrual', 'Enfermedades del sistema genitourinario', TRUE),
  ('N76.0', 'Vaginitis aguda', 'Enfermedades del sistema genitourinario', TRUE),
  ('N76.9', 'Enfermedad inflamatoria no especificada de la vagina y de la vulva', 'Enfermedades del sistema genitourinario', TRUE),

  -- Cardiología
  ('I10', 'Hipertensión esencial (primaria)', 'Enfermedades del sistema circulatorio', TRUE),
  ('I11.0', 'Enfermedad cardíaca hipertensiva con insuficiencia cardíaca', 'Enfermedades del sistema circulatorio', TRUE),
  ('I25.10', 'Enfermedad aterosclerótica del corazón sin angina de pecho', 'Enfermedades del sistema circulatorio', TRUE),
  ('I50.9', 'Insuficiencia cardíaca no especificada', 'Enfermedades del sistema circulatorio', TRUE),
  ('R07.9', 'Dolor torácico no especificado', 'Síntomas y signos generales', TRUE),

  -- Nutrición / Endocrinología
  ('E66.9', 'Obesidad no especificada', 'Enfermedades endocrinas, nutricionales y metabólicas', TRUE),
  ('E66.01', 'Obesidad mórbida debido a exceso de calorías', 'Enfermedades endocrinas, nutricionales y metabólicas', TRUE),
  ('E63.9', 'Deficiencia nutricional no especificada', 'Enfermedades endocrinas, nutricionales y metabólicas', TRUE),
  ('Z71.3', 'Consejo y vigilancia dietéticos', 'Factores que influyen en el estado de salud', TRUE),
  ('E11.9', 'Diabetes mellitus tipo 2 sin complicaciones', 'Enfermedades endocrinas, nutricionales y metabólicas', TRUE),
  ('E78.5', 'Hiperlipidemia no especificada', 'Enfermedades endocrinas, nutricionales y metabólicas', TRUE),

  -- Psiquiatría
  ('F32.9', 'Episodio depresivo no especificado', 'Trastornos mentales y del comportamiento', TRUE),
  ('F41.1', 'Trastorno de ansiedad generalizada', 'Trastornos mentales y del comportamiento', TRUE),
  ('F10.20', 'Trastorno por consumo de alcohol, no complicado', 'Trastornos mentales y del comportamiento', TRUE),
  ('F20.9', 'Esquizofrenia no especificada', 'Trastornos mentales y del comportamiento', TRUE),
  ('F41.9', 'Trastorno de ansiedad no especificado', 'Trastornos mentales y del comportamiento', TRUE),

  -- Dermatología
  ('L20.9', 'Dermatitis atópica no especificada', 'Enfermedades de la piel y tejido subcutáneo', TRUE),
  ('L30.9', 'Dermatitis no especificada', 'Enfermedades de la piel y tejido subcutáneo', TRUE),
  ('L03.90', 'Celulitis no especificada', 'Enfermedades de la piel y tejido subcutáneo', TRUE),
  ('B35.9', 'Dermatofitosis no especificada', 'Enfermedades infecciosas', TRUE),
  ('L70.0', 'Acné vulgar', 'Enfermedades de la piel y tejido subcutáneo', TRUE),

  -- Oftalmología
  ('H52.1', 'Miopía', 'Enfermedades del ojo y sus anexos', TRUE),
  ('H40.9', 'Glaucoma no especificado', 'Enfermedades del ojo y sus anexos', TRUE),
  ('H26.9', 'Catarata no especificada', 'Enfermedades del ojo y sus anexos', TRUE),
  ('H10.9', 'Conjuntivitis no especificada', 'Enfermedades del ojo y sus anexos', TRUE),
  ('H52.4', 'Presbicia', 'Enfermedades del ojo y sus anexos', TRUE)
ON CONFLICT (code) DO UPDATE SET
  description = EXCLUDED.description,
  chapter = EXCLUDED.chapter,
  is_active = EXCLUDED.is_active;
