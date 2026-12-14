-- ============================================================================
-- Migración 005 — Correlativo automático de facturas
-- Medical-System — Consultorio Médico Especializado (Venezuela)
--
-- `invoices.invoice_number` es NOT NULL y el repositorio no lo envía: la
-- numeración la genera la base de datos. Formato básico: A-00000001.
-- ============================================================================

CREATE SEQUENCE IF NOT EXISTS invoice_number_seq;

-- Si ya existen facturas (p. ej. datos de prueba), continuar después del
-- mayor número existente para evitar colisiones con la restricción UNIQUE.
DO $$
DECLARE
    max_number BIGINT;
BEGIN
    SELECT COALESCE(
        MAX(NULLIF(regexp_replace(invoice_number, '\D', '', 'g'), '')::BIGINT),
        0
    )
    INTO max_number
    FROM invoices;

    IF max_number > 0 THEN
        PERFORM setval('invoice_number_seq', max_number, true);
    END IF;
END $$;

ALTER TABLE invoices
    ALTER COLUMN invoice_number
    SET DEFAULT ('A-' || lpad(nextval('invoice_number_seq')::text, 8, '0'));

COMMENT ON SEQUENCE invoice_number_seq IS
    'Correlativo de facturas; la serie A es la predeterminada (Task 1.8).';
