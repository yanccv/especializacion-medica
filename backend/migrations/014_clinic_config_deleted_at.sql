-- ============================================================================
-- Migración 014: soft delete para clinic_config
-- El repositorio de clinic_config filtra/actualiza deleted_at, pero la tabla
-- original (001) no lo incluía. Idempotente.
-- ============================================================================
ALTER TABLE clinic_config
  ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMPTZ;

INSERT INTO schema_migrations (version, applied_at)
VALUES ('014_clinic_config_deleted_at.sql', NOW())
ON CONFLICT (version) DO NOTHING;
