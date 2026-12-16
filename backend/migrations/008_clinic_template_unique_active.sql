-- ============================================================================
-- Migración 008: una sola plantilla activa por consultorio (Task 2.3)
-- Refuerza a nivel de base de datos la regla de negocio del servicio:
-- solo puede haber una plantilla de consulta activa por clinic_config_id.
-- ============================================================================

CREATE UNIQUE INDEX IF NOT EXISTS uq_clinic_template_active
  ON clinic_consultation_templates (clinic_config_id)
  WHERE is_active = TRUE;

COMMENT ON TABLE clinic_consultation_templates IS
  'Plantilla de consulta personalizable por consultorio; derivada de specialty_templates y con una sola activa a la vez.';
