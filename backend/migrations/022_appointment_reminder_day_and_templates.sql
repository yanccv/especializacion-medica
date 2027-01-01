-- 022_appointment_reminder_day_and_templates.sql
-- Task 5.3: recordatorio del día de la cita + plantillas reminder_day por especialidad.
-- Aditivo e idempotente: no borra ni sobrescribe datos de negocio.

ALTER TABLE appointments
  ADD COLUMN IF NOT EXISTS reminder_day_sent BOOLEAN DEFAULT FALSE;

-- Plantillas WhatsApp "día de la cita" (reminder_day) por especialidad.
-- Se siembra desde specialties.config.reminder_messages.reminder_day cuando existe.
-- Si la especialidad no define reminder_day, se reutiliza el mensaje 24h como base logística.
INSERT INTO notification_templates (
    name,
    channel,
    whatsapp_template_name,
    subject,
    body_template,
    variables,
    is_active,
    specialty_id,
    reminder_stage
)
SELECT
    'recordatorio_dia_cita',
    'whatsapp',
    'appointment_reminder_day',
    NULL,
    COALESCE(
      NULLIF(TRIM(s.config #>> ARRAY['reminder_messages', 'reminder_day']), ''),
      NULLIF(TRIM(s.config #>> ARRAY['reminder_messages', 'reminder_24h']), '')
    ),
    '["nombre", "doctor", "fecha", "hora", "direccion", "indicaciones_especialidad"]'::jsonb,
    TRUE,
    s.id,
    'reminder_day'
FROM specialties s
WHERE COALESCE(
        NULLIF(TRIM(s.config #>> ARRAY['reminder_messages', 'reminder_day']), ''),
        NULLIF(TRIM(s.config #>> ARRAY['reminder_messages', 'reminder_24h']), '')
      ) IS NOT NULL
ON CONFLICT (specialty_id, channel, reminder_stage)
  WHERE specialty_id IS NOT NULL AND reminder_stage IS NOT NULL
DO NOTHING;
