-- ============================================================================
-- Migración 017 — Pagos multi-método con conversión de divisas (Task 4.7)
-- Medical-System — Consultorio Médico Especializado (Venezuela)
--
-- Añade tasa de cambio y monto convertido a la moneda de la factura para
-- soportar abonos parciales y pagos en VES/USD/COP. Idempotente.
-- ============================================================================

ALTER TABLE payments
  ADD COLUMN IF NOT EXISTS exchange_rate NUMERIC(14,6) DEFAULT 1.00;

ALTER TABLE payments
  ADD COLUMN IF NOT EXISTS amount_in_invoice_currency NUMERIC(14,2) DEFAULT 0;

UPDATE payments
SET exchange_rate = 1.00
WHERE exchange_rate IS NULL OR exchange_rate = 0;

UPDATE payments
SET amount_in_invoice_currency = amount
WHERE amount_in_invoice_currency IS NULL OR amount_in_invoice_currency = 0;

ALTER TABLE payments
  ALTER COLUMN amount_in_invoice_currency SET NOT NULL;

CREATE INDEX IF NOT EXISTS idx_payments_paid_at ON payments(paid_at DESC);
