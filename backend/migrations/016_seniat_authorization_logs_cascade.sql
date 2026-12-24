-- ============================================================================
-- Migración 016 — Cascada de logs SENIAT al eliminar facturas (Task 4.5)
-- Medical-System — Consultorio Médico Especializado (Venezuela)
--
-- Permite eliminar facturas sin violar la FK de seniat_authorization_logs.
-- Idempotente.
-- ============================================================================

ALTER TABLE seniat_authorization_logs
  DROP CONSTRAINT IF EXISTS seniat_authorization_logs_invoice_id_fkey;

ALTER TABLE seniat_authorization_logs
  ADD CONSTRAINT seniat_authorization_logs_invoice_id_fkey
  FOREIGN KEY (invoice_id) REFERENCES invoices(id) ON DELETE CASCADE;
