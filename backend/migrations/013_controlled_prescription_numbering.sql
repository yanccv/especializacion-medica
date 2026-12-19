-- ============================================================================
-- Migración 013: numeración consecutiva de recetas controladas (Task 3.5)
-- Serie E = estupefacientes, serie P = psicotrópicos. El consecutivo es anual
-- y se incrementa dentro de la transacción que crea la receta, de modo que un
-- ROLLBACK no deje huecos en la numeración.
-- Idempotente.
-- ============================================================================

CREATE TABLE IF NOT EXISTS prescription_number_series (
    series_code VARCHAR(2) NOT NULL CHECK (series_code IN ('E', 'P')),
    year INTEGER NOT NULL,
    last_number INTEGER NOT NULL DEFAULT 0 CHECK (last_number >= 0),
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    PRIMARY KEY (series_code, year)
);

COMMENT ON TABLE prescription_number_series IS
    'Consecutivo anual por serie de recetas controladas (E/P), usado por RX-…';
