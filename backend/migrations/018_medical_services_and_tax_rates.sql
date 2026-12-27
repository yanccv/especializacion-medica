-- ============================================================================
-- Migración 018 — Servicios médicos e impuestos IVA/ISLR (catálogo + vigencias)
-- Medical-System — Consultorio Médico Especializado (Venezuela)
--
-- - tax_rates: catálogo histórico de tasas IVA/ISLR con vigencia por fechas.
-- - medical_services: servicios prestados por médico, seleccionables en factura.
-- - invoice_items.medical_service_id: trazabilidad opcional del servicio facturado.
--
-- Idempotente.
-- ============================================================================

CREATE TABLE IF NOT EXISTS tax_rates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tax_type VARCHAR(10) NOT NULL CHECK (tax_type IN ('IVA', 'ISLR')),
  percentage NUMERIC(5,2) NOT NULL CHECK (percentage >= 0 AND percentage <= 100),
  effective_from DATE NOT NULL,
  effective_to DATE NULL,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  CONSTRAINT tax_rates_effective_range_chk CHECK (
    effective_to IS NULL OR effective_to >= effective_from
  )
);

CREATE INDEX IF NOT EXISTS idx_tax_rates_type_active
  ON tax_rates (tax_type, effective_to, effective_from DESC);

CREATE TABLE IF NOT EXISTS medical_services (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  doctor_id UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  name VARCHAR(200) NOT NULL,
  description TEXT,
  unit_price NUMERIC(14,2) NOT NULL DEFAULT 0 CHECK (unit_price >= 0),
  currency CHAR(3) NOT NULL DEFAULT 'VES' CHECK (currency IN ('VES', 'USD', 'COP')),
  includes_iva BOOLEAN NOT NULL DEFAULT FALSE,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_medical_services_doctor
  ON medical_services (doctor_id, is_active, name);

ALTER TABLE invoice_items
  ADD COLUMN IF NOT EXISTS medical_service_id UUID REFERENCES medical_services(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_invoice_items_medical_service
  ON invoice_items (medical_service_id);

-- Tasa IVA inicial a partir de la configuración vigente del consultorio (si existe),
-- o 16% como fallback.
INSERT INTO tax_rates (tax_type, percentage, effective_from, effective_to)
SELECT
  'IVA',
  COALESCE(
    (SELECT tax_rate FROM clinic_config WHERE is_active = TRUE ORDER BY created_at DESC LIMIT 1),
    16.00
  ),
  CURRENT_DATE,
  NULL
WHERE NOT EXISTS (SELECT 1 FROM tax_rates WHERE tax_type = 'IVA');
