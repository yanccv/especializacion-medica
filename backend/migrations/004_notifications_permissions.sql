-- ============================================================================
-- Migración 004: Permisos del módulo de notificaciones
-- El módulo usaba permisos que no existían en el seed inicial.
-- ============================================================================

INSERT INTO permissions (name, resource, action, description) VALUES
    ('notifications:read', 'notifications', 'read', 'Ver plantillas y logs de notificaciones'),
    ('notifications:write', 'notifications', 'write', 'Crear y editar plantillas de notificaciones'),
    ('notifications:send_email', 'notifications', 'send_email', 'Enviar notificaciones por correo'),
    ('notifications:send_whatsapp', 'notifications', 'send_whatsapp', 'Enviar notificaciones por WhatsApp')
ON CONFLICT (name) DO NOTHING;

-- Administrador: todos los permisos de notificaciones
INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM roles r, permissions p
WHERE r.name = 'administrador'
  AND p.resource = 'notifications'
ON CONFLICT (role_id, permission_id) DO NOTHING;

-- Médico titular: lectura y envío
INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM roles r, permissions p
WHERE r.name = 'medico_titular'
  AND p.resource = 'notifications'
  AND p.action IN ('read', 'send_email', 'send_whatsapp')
ON CONFLICT (role_id, permission_id) DO NOTHING;

-- ============================================================================
-- FIN DE MIGRACIÓN 004
-- ============================================================================
