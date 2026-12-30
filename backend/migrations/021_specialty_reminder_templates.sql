-- ============================================================================
-- Migración 021 — Plantillas de recordatorio según especialidad (Task 5.2)
-- Medical-System — Consultorio Médico Especializado (Venezuela)
--
-- Vincula `notification_templates` a una especialidad y etapa de recordatorio,
-- sembrando una plantilla por especialidad y etapa a partir de
-- `specialties.config.reminder_messages`. Aditiva e idempotente: no sobrescribe
-- plantillas personalizadas por el usuario ni modifica datos de negocio.
-- ============================================================================

ALTER TABLE notification_templates
  ADD COLUMN IF NOT EXISTS specialty_id UUID REFERENCES specialties(id) ON DELETE CASCADE;

ALTER TABLE notification_templates
  ADD COLUMN IF NOT EXISTS reminder_stage VARCHAR(30);

COMMENT ON COLUMN notification_templates.specialty_id IS
  'Especialidad a la que pertenece la plantilla; NULL = plantilla genérica de respaldo.';

COMMENT ON COLUMN notification_templates.reminder_stage IS
  'Etapa del flujo de recordatorios: confirmation, reminder_48h o reminder_24h.';

CREATE UNIQUE INDEX IF NOT EXISTS uq_notification_templates_specialty_stage_channel
  ON notification_templates (specialty_id, channel, reminder_stage)
  WHERE specialty_id IS NOT NULL AND reminder_stage IS NOT NULL;

INSERT INTO notification_templates (
  name, channel, whatsapp_template_name, subject, body_template, variables,
  is_active, specialty_id, reminder_stage
)
SELECT
  CASE stages.stage
    WHEN 'confirmation' THEN 'confirmacion_cita'
    WHEN 'reminder_48h' THEN 'recordatorio_48h'
    ELSE 'recordatorio_24h'
  END,
  'whatsapp',
  CASE stages.stage
    WHEN 'confirmation' THEN 'appointment_confirmation'
    WHEN 'reminder_48h' THEN 'appointment_reminder_48h'
    ELSE 'appointment_reminder_24h'
  END,
  NULL,
  s.config #>> ARRAY['reminder_messages', stages.stage],
  '["nombre", "doctor", "fecha", "hora", "direccion", "indicaciones_especialidad"]'::jsonb,
  TRUE,
  s.id,
  stages.stage
FROM specialties s
CROSS JOIN (VALUES ('confirmation'), ('reminder_48h'), ('reminder_24h')) AS stages(stage)
WHERE NULLIF(TRIM(COALESCE(s.config #>> ARRAY['reminder_messages', stages.stage], '')), '') IS NOT NULL
ON CONFLICT (specialty_id, channel, reminder_stage)
  WHERE specialty_id IS NOT NULL AND reminder_stage IS NOT NULL
  DO NOTHING;
