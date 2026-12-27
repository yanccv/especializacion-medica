-- ============================================================================
-- Migración 019: Configuración de WhatsApp Business API (Task 5.1)
-- Almacena una única fila de configuración del canal. El access token se
-- guarda cifrado (AES-256-GCM) y nunca se expone por API.
-- ============================================================================

CREATE TABLE IF NOT EXISTS whatsapp_config (
    id SMALLINT PRIMARY KEY DEFAULT 1 CHECK (id = 1),
    mode VARCHAR(10) NOT NULL DEFAULT 'mock' CHECK (mode IN ('mock', 'live')),
    api_url VARCHAR(255) NOT NULL DEFAULT 'https://graph.facebook.com/v18.0',
    phone_number_id VARCHAR(100) NOT NULL DEFAULT '',
    access_token_encrypted TEXT,
    verify_token VARCHAR(255) NOT NULL DEFAULT '',
    default_language VARCHAR(10) NOT NULL DEFAULT 'es_VE',
    is_enabled BOOLEAN NOT NULL DEFAULT TRUE,
    updated_by UUID REFERENCES users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO whatsapp_config (id) VALUES (1) ON CONFLICT (id) DO NOTHING;

-- notification_logs no tenía columna de actualización; requerida para registrar
-- cambios de estado reportados por los webhooks de WhatsApp Business.
ALTER TABLE notification_logs ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ DEFAULT NOW();

-- ============================================================================
-- FIN DE MIGRACIÓN 019
-- ============================================================================
