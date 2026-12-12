-- ============================================================================
-- Migración 003: Configuración inicial del consultorio y usuario administrador
-- Credenciales de prueba documentadas:
--   usuario:    admin@medical-vital.ve
--   contraseña: Test1234!
-- ============================================================================

-- Configuración base del consultorio (una sola activa)
INSERT INTO clinic_config (
    name,
    rif,
    address,
    city,
    state,
    phone,
    email,
    consultation_fee,
    currency,
    tax_rate,
    mpps_registration,
    license_number,
    establishment_code,
    point_of_sale,
    is_active
) VALUES (
    'Consultorio Médico Medical-System',
    'J-00000000-0',
    'Dirección del consultorio',
    'Caracas',
    'Distrito Capital',
    '+58 212 000 0000',
    'admin@medical-vital.ve',
    0,
    'VES',
    16.00,
    'MPPS-000000',
    'CMDCV-000000',
    '0000',
    '0001',
    TRUE
)
ON CONFLICT (rif) DO NOTHING;

-- Usuario administrador inicial
INSERT INTO users (
    email,
    password_hash,
    full_name,
    cedula,
    role_id,
    clinic_config_id,
    time_zone,
    is_active
)
SELECT
    'admin@medical-vital.ve',
    '$2a$10$e1k1s3OThxBNPtFBVM1B.uCpVigani2VlNUOHRv0wzHVMJ8ocaDRu',
    'Administrador Medical-System',
    'V-00000000',
    r.id,
    c.id,
    'America/Caracas',
    TRUE
FROM roles r
CROSS JOIN clinic_config c
WHERE r.name = 'administrador'
  AND c.rif = 'J-00000000-0'
ON CONFLICT (email) DO NOTHING;

-- ============================================================================
-- FIN DE MIGRACIÓN 003
-- ============================================================================
