-- ============================================================================
-- Migración 020 — Monedas visibles en la factura física
-- Medical-System — Consultorio Médico Especializado (Venezuela)
--
-- Permite configurar en clinic_config qué monedas deben mostrarse en la
-- factura física/PDF y en todas las vistas de facturas. La tabla
-- currency_rates (migración 001) almacena las tasas vigentes por fecha.
-- Aditiva: no modifica ni elimina ningún registro de negocio existente.
-- ============================================================================

ALTER TABLE clinic_config
  ADD COLUMN IF NOT EXISTS invoice_currencies JSONB NOT NULL DEFAULT '["VES"]'::jsonb;

COMMENT ON COLUMN clinic_config.invoice_currencies IS
  'Monedas que deben aparecer en la factura física y en las vistas de facturas (subconjunto de VES, USD, COP).';
