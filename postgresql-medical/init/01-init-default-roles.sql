-- ============================================================================
// Script de inicialización 01: Roles y permisos por defecto
// Se ejecuta automáticamente en el primer arranque del contenedor
// ============================================================================

-- Crear roles del sistema (no eliminables)
INSERT INTO roles (name, description, is_system) VALUES
    ('administrador', 'Configuración general, gestión de usuarios, reportes globales', true),
    ('medico_titular', 'Dueño del consultorio, gestiona agenda, pacientes, consultas, recetas, facturas', true),
    ('asistente', 'Apoya en agenda, registro de pacientes y facturación', true),
    ('patient', 'Usuario del portal web: ver citas, descargar recetas y facturas', true)
ON CONFLICT (name) DO NOTHING;

-- Crear permisos granulares
INSERT INTO permissions (name, resource, action, description) VALUES
    -- Usuarios
    ('users:read', 'users', 'read', 'Listar y ver usuarios'),
    ('users:write', 'users', 'write', 'Crear y editar usuarios'),
    ('users:delete', 'users', 'delete', 'Desactivar usuarios'),
    ('users:assign_role', 'users', 'assign_role', 'Asignar roles a usuarios'),

    -- Pacientes
    ('patients:read', 'patients', 'read', 'Ver pacientes'),
    ('patients:write', 'patients', 'write', 'Crear y editar pacientes'),
    ('patients:delete', 'patients', 'delete', 'Eliminar pacientes'),
    ('patients:export', 'patients', 'export', 'Exportar datos de pacientes'),

    -- Citas
    ('appointments:read', 'appointments', 'read', 'Ver citas'),
    ('appointments:write', 'appointments', 'write', 'Crear y editar citas'),
    ('appointments:delete', 'appointments', 'delete', 'Cancelar citas'),
    ('appointments:confirm', 'appointments', 'confirm', 'Confirmar citas'),

    -- Consultas clínicas
    ('consultations:read', 'consultations', 'read', 'Ver consultas clínicas'),
    ('consultations:write', 'consultations', 'write', 'Crear y editar consultas'),
    ('consultations:delete', 'consultations', 'delete', 'Eliminar consultas'),
    ('consultations:sign', 'consultations', 'sign', 'Firmar consultas digitalmente'),

    -- Recetas
    ('prescriptions:read', 'prescriptions', 'read', 'Ver recetas'),
    ('prescriptions:write', 'prescriptions', 'write', 'Crear y editar recetas'),
    ('prescriptions:delete', 'prescriptions', 'delete', 'Eliminar recetas'),
    ('prescriptions:send_email', 'prescriptions', 'send_email', 'Enviar recetas por correo'),
    ('prescriptions:send_whatsapp', 'prescriptions', 'send_whatsapp', 'Enviar recetas por WhatsApp'),

    -- Facturas
    ('invoices:read', 'invoices', 'read', 'Ver facturas'),
    ('invoices:write', 'invoices', 'write', 'Crear y editar facturas'),
    ('invoices:delete', 'invoices', 'delete', 'Anular facturas'),
    ('invoices:send_seniat', 'invoices', 'send', 'Enviar facturas al SENIAT'),
    ('invoices:annul', 'invoices', 'annul', 'Anular facturas autorizadas'),
    ('invoices:export', 'invoices', 'export', 'Exportar facturas'),

    -- Configuración del consultorio
    ('clinic_config:read', 'clinic_config', 'read', 'Ver configuración del consultorio'),
    ('clinic_config:write', 'clinic_config', 'write', 'Editar configuración del consultorio'),

    -- Reportes
    ('reports:read', 'reports', 'read', 'Ver reportes'),
    ('reports:export', 'reports', 'export', 'Exportar reportes'),

    -- Auditoría
    ('audit_logs:read', 'audit_logs', 'read', 'Ver logs de auditoría'),

    -- Roles y permisos (solo administrador)
    ('roles:read', 'roles', 'read', 'Ver roles'),
    ('roles:write', 'roles', 'write', 'Crear y editar roles'),
    ('roles:delete', 'roles', 'delete', 'Eliminar roles'),
    ('permissions:read', 'permissions', 'read', 'Ver permisos'),
    ('permissions:write', 'permissions', 'write', 'Crear y editar permisos')
ON CONFLICT (name) DO NOTHING;

-- Asignar todos los permisos al rol administrador
INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM roles r, permissions p
WHERE r.name = 'administrador'
ON CONFLICT (role_id, permission_id) DO NOTHING;

-- Asignar permisos al rol medico_titular (acceso completo a su consultorio)
INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM roles r, permissions p
WHERE r.name = 'medico_titular'
  AND p.resource IN (
    'users', 'patients', 'appointments', 'consultations',
    'prescriptions', 'invoices', 'clinic_config', 'reports', 'audit_logs'
  )
ON CONFLICT (role_id, permission_id) DO NOTHING;

-- Asignar permisos al rol asistente (agenda, pacientes, facturas)
INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM roles r, permissions p
WHERE r.name = 'asistente'
  AND p.resource IN (
    'patients', 'appointments', 'invoices', 'prescriptions'
  )
  AND p.action IN ('read', 'write')
ON CONFLICT (role_id, permission_id) DO NOTHING;

-- Asignar permisos al rol patient (solo lectura de sus propios datos)
INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM roles r, permissions p
WHERE r.name = 'patient'
  AND p.resource IN ('appointments', 'prescriptions', 'invoices')
  AND p.action = 'read'
ON CONFLICT (role_id, permission_id) DO NOTHING;

-- ============================================================================
// FIN DE 01-init-default-roles.sql
// ============================================================================