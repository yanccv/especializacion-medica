-- ============================================================================
-- Migración 015 — Serie de facturación por defecto (Task 4.1)
-- Medical-System — Consultorio Médico Especializado (Venezuela)
--
-- Siembra la serie "A" para cada consultorio activo que no la tenga,
-- y sincroniza las series activas con el mayor correlativo ya emitido
-- para evitar colisiones con facturas creadas con la secuencia heredada.
-- Idempotente.
-- ============================================================================

INSERT INTO invoice_series (
    clinic_config_id, series_code, establishment_code, point_of_sale, last_number, is_active
)
SELECT
    c.id,
    'A',
    c.establishment_code,
    c.point_of_sale,
    COALESCE((
        SELECT MAX(NULLIF(regexp_replace(i.invoice_number, '\D', '', 'g'), '')::BIGINT)
          FROM invoices i
         WHERE i.invoice_number LIKE 'A-%'
    ), 0),
    TRUE
FROM clinic_config c
WHERE c.is_active = TRUE
  AND NOT EXISTS (
    SELECT 1 FROM invoice_series s
     WHERE s.clinic_config_id = c.id AND s.series_code = 'A'
  );

-- Las series pertenecen al consultorio: se eliminan en cascada con él.
ALTER TABLE invoice_series
    DROP CONSTRAINT IF EXISTS invoice_series_clinic_config_id_fkey;

ALTER TABLE invoice_series
    ADD CONSTRAINT invoice_series_clinic_config_id_fkey
    FOREIGN KEY (clinic_config_id) REFERENCES clinic_config(id) ON DELETE CASCADE;

UPDATE invoice_series s
   SET last_number = GREATEST(
         s.last_number,
         COALESCE((
           SELECT MAX(NULLIF(regexp_replace(i.invoice_number, '\D', '', 'g'), '')::BIGINT)
             FROM invoices i
            WHERE i.invoice_number LIKE s.series_code || '-%'
         ), 0)
       )
 WHERE s.is_active = TRUE;
