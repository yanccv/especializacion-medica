-- ============================================================================
-- Migración 011: Tipos de receta + regla por especialidad (Task 2.8)
-- Catálogo base: común, estupefaciente, psicotrópico.
-- Backfill: allowed_prescription_types en specialties.config según handles_controlled.
-- Idempotente.
-- ============================================================================

INSERT INTO prescription_types (name, code, requires_special_form, max_renewals, is_active)
VALUES
  ('Receta común', 'COMMON', FALSE, 0, TRUE),
  ('Receta de estupefacientes', 'NARCOTIC', TRUE, 0, TRUE),
  ('Receta de psicotrópicos', 'PSYCHOTROPIC', TRUE, 0, TRUE)
ON CONFLICT (code) DO UPDATE SET
  name = EXCLUDED.name,
  requires_special_form = EXCLUDED.requires_special_form,
  max_renewals = EXCLUDED.max_renewals,
  is_active = EXCLUDED.is_active;

-- Backfill config.allowed_prescription_types para especialidades existentes
UPDATE specialties
SET config = jsonb_set(
      COALESCE(config, '{}'::jsonb),
      '{allowed_prescription_types}',
      CASE
        WHEN COALESCE((config->>'handles_controlled')::boolean, handles_controlled_substances, false)
          THEN '["COMMON","NARCOTIC","PSYCHOTROPIC"]'::jsonb
        ELSE '["COMMON"]'::jsonb
      END
    ),
    updated_at = NOW();
