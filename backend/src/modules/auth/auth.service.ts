/**
 * Servicio de autenticación — Lógica de negocio
 * Medical-System — Consultorio Médico Especializado (Venezuela)
 */

import { Client } from 'pg';
import {
  LoginInput,
  LoginResult,
  RegisterInput,
  ChangePasswordInput,
  JwtConfig,
} from './auth.types';
import {
  generateAccessToken,
  generateRefreshToken,
  verifyRefreshToken,
  buildAuthUser,
} from './jwt.utils';
import { hashPassword, comparePassword, validatePassword } from './password.utils';

/**
 * Consulta un usuario por email junto con su rol y permisos
 */
async function getUserByEmailWithPermissions(
  client: Client,
  email: string
): Promise<{
  id: string;
  email: string;
  full_name: string;
  cedula: string;
  role_id: string;
  role_name: string;
  clinic_config_id?: string;
  password_hash: string;
  is_active: boolean;
  permissions: string[];
} | null> {
  const query = `
    SELECT
      u.id,
      u.email,
      u.full_name,
      u.cedula,
      u.role_id,
      r.name AS role_name,
      u.clinic_config_id,
      u.password_hash,
      u.is_active,
      COALESCE(
        jsonb_agg(
          DISTINCT jsonb_build_object(
            'resource', p.resource,
            'action', p.action
          )
        ) FILTER (WHERE p.id IS NOT NULL),
        '[]'::jsonb
      ) AS permissions_raw
    FROM users u
    INNER JOIN roles r ON u.role_id = r.id
    LEFT JOIN role_permissions rp ON r.id = rp.role_id
    LEFT JOIN permissions p ON rp.permission_id = p.id
    WHERE u.email = $1 AND u.deleted_at IS NULL
    GROUP BY u.id, u.email, u.full_name, u.cedula, u.role_id, r.name, u.clinic_config_id, u.password_hash, u.is_active
  `;

  const result = await client.query(query, [email]);

  if (result.rows.length === 0) {
    return null;
  }

  const row = result.rows[0];

  // Convertir permisos de JSONB a array de strings "resource:action"
  const permissions: string[] = row.permissions_raw.map(
    (p: { resource: string; action: string }) => `${p.resource}:${p.action}`
  );

  return {
    id: row.id,
    email: row.email,
    full_name: row.full_name,
    cedula: row.cedula,
    role_id: row.role_id,
    role_name: row.role_name,
    clinic_config_id: row.clinic_config_id,
    password_hash: row.password_hash,
    is_active: row.is_active,
    permissions,
  };
}

/**
 * Actualiza el hash de contraseña de un usuario
 */
async function updateUserPassword(
  client: Client,
  userId: string,
  newPasswordHash: string
): Promise<void> {
  await client.query(
    'UPDATE users SET password_hash = $1, updated_at = NOW() WHERE id = $2 AND deleted_at IS NULL',
    [newPasswordHash, userId]
  );
}

/**
 * Realiza el proceso de login
 * @param client - Cliente de base de datos
 * @param input - Credenciales de entrada
 * @param config - Configuración JWT
 * @returns Resultado con usuario, access_token y refresh_token
 */
export async function login(
  client: Client,
  input: LoginInput,
  config: JwtConfig
): Promise<LoginResult> {
  // 1. Buscar usuario por email
  const user = await getUserByEmailWithPermissions(client, input.email);

  if (!user) {
    throw new Error('Credenciales inválidas');
  }

  // 2. Verificar que el usuario esté activo
  if (!user.is_active) {
    throw new Error('La cuenta está desactivada');
  }

  // 3. Verificar contraseña
  const passwordMatch = await comparePassword(input.password, user.password_hash);
  if (!passwordMatch) {
    throw new Error('Credenciales inválidas');
  }

  // 4. Construir objeto AuthUser
  const authUser = buildAuthUser(user, user.permissions);

  // 5. Generar tokens
  const { token: accessToken, expiresIn: accessExpiresIn } = generateAccessToken(
    {
      sub: authUser.id,
      email: authUser.email,
      role_id: authUser.role_id,
      role_name: authUser.role_name,
      permissions: authUser.permissions,
      clinic_config_id: authUser.clinic_config_id,
    },
    config
  );

  const { token: refreshToken } = generateRefreshToken(
    {
      sub: authUser.id,
      token_type: 'refresh',
    },
    config
  );

  return {
    user: authUser,
    access_token: accessToken,
    refresh_token: refreshToken,
    expires_in: accessExpiresIn,
  };
}

/**
 * Renueva un access token usando un refresh token válido
 * @param client - Cliente de base de datos
 * @param refreshToken - Refresh token
 * @param config - Configuración JWT
 * @returns Nuevo access token y refresh token
 */
export async function refreshAccessToken(
  client: Client,
  refreshToken: string,
  config: JwtConfig
): Promise<{
  access_token: string;
  refresh_token: string;
  expires_in: number;
}> {
  // 1. Verificar refresh token
  const decoded = verifyRefreshToken(refreshToken, config);

  // 2. Buscar usuario
  const user = await getUserByEmailWithPermissions(client, decoded.sub);

  if (!user) {
    throw new Error('Usuario no encontrado');
  }

  if (!user.is_active) {
    throw new Error('La cuenta está desactivada');
  }

  // 3. Construir AuthUser
  const authUser = buildAuthUser(user, user.permissions);

  // 4. Generar nuevos tokens
  const { token: accessToken, expiresIn: accessExpiresIn } = generateAccessToken(
    {
      sub: authUser.id,
      email: authUser.email,
      role_id: authUser.role_id,
      role_name: authUser.role_name,
      permissions: authUser.permissions,
      clinic_config_id: authUser.clinic_config_id,
    },
    config
  );

  const { token: newRefreshToken } = generateRefreshToken(
    {
      sub: authUser.id,
      token_type: 'refresh',
    },
    config
  );

  return {
    access_token: accessToken,
    refresh_token: newRefreshToken,
    expires_in: accessExpiresIn,
  };
}

/**
 * Cambia la contraseña de un usuario
 * @param client - Cliente de base de datos
 * @param input - Datos de cambio de contraseña
 * @param config - Configuración JWT (para validar contraseña actual si es necesario)
 */
export async function changePassword(
  client: Client,
  input: ChangePasswordInput
): Promise<void> {
  // 1. Validar nueva contraseña
  const validation = validatePassword(input.new_password);
  if (!validation.valid) {
    throw new Error(validation.error);
  }

  // 2. Buscar usuario y su hash actual
  const user = await getUserByEmailWithPermissions(client, input.user_id);

  if (!user) {
    throw new Error('Usuario no encontrado');
  }

  // 3. Verificar contraseña actual
  const currentMatch = await comparePassword(
    input.current_password,
    user.password_hash
  );
  if (!currentMatch) {
    throw new Error('La contraseña actual es incorrecta');
  }

  // 4. Verificar que la nueva contraseña sea diferente
  const samePassword = await comparePassword(
    input.new_password,
    user.password_hash
  );
  if (samePassword) {
    throw new Error('La nueva contraseña debe ser diferente de la actual');
  }

  // 5. Hash de la nueva contraseña y actualizar
  const newHash = await hashPassword(input.new_password);
  await updateUserPassword(client, input.user_id, newHash);
}

/**
 * Obtiene los permisos de un usuario por su ID
 */
export async function getUserPermissions(
  client: Client,
  userId: string
): Promise<string[]> {
  const user = await getUserByEmailWithPermissions(client, userId);
  if (!user) {
    return [];
  }
  return user.permissions;
}

/**
 * Verifica si un usuario tiene un permiso específico
 * @param permissions - Lista de permisos del usuario ("resource:action")
 * @param requiredPermission - Permiso requerido ("resource:action")
 * @returns true si tiene el permiso
 */
export function hasPermission(
  permissions: string[],
  requiredPermission: string
): boolean {
  return permissions.includes(requiredPermission);
}

/**
 * Verifica si un usuario tiene alguno de los permisos requeridos
 * @param permissions - Lista de permisos del usuario
 * @param requiredPermissions - Lista de permisos requeridos
 * @returns true si tiene al menos uno
 */
export function hasAnyPermission(
  permissions: string[],
  requiredPermissions: string[]
): boolean {
  return requiredPermissions.some((p) => permissions.includes(p));
}

/**
 * Registra un usuario público con rol "patient".
 * Nunca confía en role_id del cliente: el rol se resuelve por nombre.
 */
export async function register(
  client: Client,
  input: RegisterInput,
  config: JwtConfig
): Promise<LoginResult> {
  const email = (input.email || '').trim().toLowerCase();
  const fullName = (input.full_name || '').trim();
  const cedula = (input.cedula || '').trim();

  if (!email || !fullName || !cedula || !input.password) {
    throw new Error('Email, contraseña, nombre y cédula son requeridos');
  }

  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailRegex.test(email)) {
    throw new Error('Formato de correo electrónico inválido');
  }

  const passwordValidation = validatePassword(input.password);
  if (!passwordValidation.valid) {
    throw new Error(passwordValidation.error || 'Contraseña inválida');
  }

  const roleResult = await client.query(
    "SELECT id, name FROM roles WHERE name = $1 AND is_active = TRUE LIMIT 1",
    ['patient']
  );
  if (roleResult.rows.length === 0) {
    throw new Error('Rol de registro no disponible');
  }
  const role = roleResult.rows[0];

  const emailExists = await client.query(
    'SELECT id FROM users WHERE email = $1 AND deleted_at IS NULL LIMIT 1',
    [email]
  );
  if (emailExists.rows.length > 0) {
    throw new Error('Ya existe un usuario con este correo electrónico');
  }

  const cedulaExists = await client.query(
    'SELECT id FROM users WHERE cedula = $1 AND deleted_at IS NULL LIMIT 1',
    [cedula]
  );
  if (cedulaExists.rows.length > 0) {
    throw new Error('Ya existe un usuario con esta cédula');
  }

  const passwordHash = await hashPassword(input.password);

  const insert = await client.query(
    `INSERT INTO users (email, password_hash, full_name, cedula, role_id, phone, whatsapp, is_active)
     VALUES ($1, $2, $3, $4, $5, $6, $7, TRUE)
     RETURNING id`,
    [email, passwordHash, fullName, cedula, role.id, input.phone ?? null, input.whatsapp ?? null]
  );

  const userId = insert.rows[0].id as string;
  const created = await getUserByEmailWithPermissions(client, email);
  if (!created) {
    throw new Error('No se pudo cargar el usuario registrado');
  }

  const authUser = buildAuthUser(created, created.permissions);
  const { token: accessToken, expiresIn } = generateAccessToken(
    {
      sub: userId,
      email: authUser.email,
      role_id: authUser.role_id,
      role_name: authUser.role_name,
      permissions: authUser.permissions,
      clinic_config_id: authUser.clinic_config_id,
    },
    config
  );
  const { token: refreshToken } = generateRefreshToken(
    { sub: userId, token_type: 'refresh' },
    config
  );

  return {
    user: authUser,
    access_token: accessToken,
    refresh_token: refreshToken,
    expires_in: expiresIn,
  };
}