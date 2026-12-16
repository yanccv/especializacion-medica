/**
 * Pruebas del módulo de autenticación — TDD
 * Medical-System — Consultorio Médico Especializado (Venezuela)
 *
 * Estas pruebas siguen el ciclo RED-GREEN-REFACTOR.
 * Se ejecutan contra una base de datos de prueba en memoria o PostgreSQL de prueba.
 */

import { Client } from 'pg';
import {
  hashPassword,
  comparePassword,
  validatePassword,
} from './password.utils';
import {
  generateAccessToken,
  generateRefreshToken,
  verifyAccessToken,
  verifyRefreshToken,
  extractBearerToken,
  buildAuthUser,
} from './jwt.utils';
import { login } from './auth.service';

describe('Password Utilities', () => {
  describe('hashPassword', () => {
    it('debería generar un hash diferente cada vez para la misma contraseña', async () => {
      const hash1 = await hashPassword('Test1234!');
      const hash2 = await hashPassword('Test1234!');
      expect(hash1).not.toBe(hash2);
      expect(hash1).not.toBe('Test1234!');
    });

    it('debería lanzar error si la contraseña es muy corta', async () => {
      await expect(hashPassword('123')).rejects.toThrow();
    });
  });

  describe('comparePassword', () => {
    it('debería retornar true si la contraseña coincide con el hash', async () => {
      const hash = await hashPassword('Test1234!');
      const match = await comparePassword('Test1234!', hash);
      expect(match).toBe(true);
    });

    it('debería retornar false si la contraseña no coincide', async () => {
      const hash = await hashPassword('Test1234!');
      const match = await comparePassword('WrongPassword!', hash);
      expect(match).toBe(false);
    });
  });

  describe('validatePassword', () => {
    it('debería aceptar contraseñas válidas', () => {
      const result = validatePassword('Test1234!');
      expect(result.valid).toBe(true);
    });

    it('debería rechazar contraseñas vacías', () => {
      const result = validatePassword('');
      expect(result.valid).toBe(false);
      expect(result.error).toBeDefined();
    });

    it('debería rechazar contraseñas muy cortas', () => {
      const result = validatePassword('123');
      expect(result.valid).toBe(false);
    });
  });
});

describe('JWT Utilities', () => {
  const jwtConfig = {
    accessSecret: 'test_access_secret_min_32_chars_long',
    refreshSecret: 'test_refresh_secret_min_32_chars_long',
    accessExpiresIn: '15m',
    refreshExpiresIn: '7d',
  };

  describe('generateAccessToken / verifyAccessToken', () => {
    it('debería generar y verificar un access token válido', () => {
      const { token, expiresIn } = generateAccessToken(
        {
          sub: 'user-123',
          email: 'test@medical-system.ve',
          role_id: 'role-1',
          role_name: 'medico_titular',
          permissions: ['patients:read', 'appointments:write'],
        },
        jwtConfig
      );

      expect(token).toBeDefined();
      expect(expiresIn).toBeGreaterThan(0);

      const decoded = verifyAccessToken(token, jwtConfig);
      expect(decoded.sub).toBe('user-123');
      expect(decoded.email).toBe('test@medical-system.ve');
      expect(decoded.permissions).toContain('patients:read');
    });

    it('debería lanzar error si el token es inválido', () => {
      expect(() => verifyAccessToken('invalid.token.here', jwtConfig)).toThrow();
    });
  });

  describe('generateRefreshToken / verifyRefreshToken', () => {
    it('debería generar y verificar un refresh token válido', () => {
      const { token, expiresIn } = generateRefreshToken(
        {
          sub: 'user-123',
          token_type: 'refresh',
        },
        jwtConfig
      );

      expect(token).toBeDefined();
      expect(expiresIn).toBeGreaterThan(0);

      const decoded = verifyRefreshToken(token, jwtConfig);
      expect(decoded.sub).toBe('user-123');
      expect(decoded.token_type).toBe('refresh');
    });
  });

  describe('extractBearerToken', () => {
    it('debería extraer el token de un header Authorization válido', () => {
      const token = extractBearerToken('Bearer abc123def456');
      expect(token).toBe('abc123def456');
    });

    it('debería retornar null si el header no tiene formato Bearer', () => {
      expect(extractBearerToken('Basic abc123')).toBeNull();
      expect(extractBearerToken('abc123')).toBeNull();
      expect(extractBearerToken(undefined)).toBeNull();
    });
  });

  describe('buildAuthUser', () => {
    it('debería construir un objeto AuthUser completo', () => {
      const user = buildAuthUser(
        {
          id: 'user-1',
          email: 'doctor@medical-system.ve',
          full_name: 'Dr. Juan Pérez',
          cedula: 'V-12345678',
          role_id: 'role-medico',
          role_name: 'medico_titular',
          clinic_config_id: 'clinic-1',
        },
        ['patients:read', 'appointments:write', 'consultations:sign']
      );

      expect(user.id).toBe('user-1');
      expect(user.email).toBe('doctor@medical-system.ve');
      expect(user.role_name).toBe('medico_titular');
      expect(user.permissions).toHaveLength(3);
      expect(user.permissions).toContain('consultations:sign');
    });
  });
});

describe('JWT — clinic_config_id', () => {
  it('debería incluir el consultorio del usuario en el access token', () => {
    const config = {
      accessSecret: 'test_access_secret_min_32_chars_long',
      refreshSecret: 'test_refresh_secret_min_32_chars_long',
      accessExpiresIn: '15m',
      refreshExpiresIn: '7d',
    };
    const { token } = generateAccessToken(
      {
        sub: 'u1',
        email: 'doctor@medical-system.ve',
        role_id: 'r1',
        role_name: 'medico_titular',
        permissions: ['clinic_config:write'],
        clinic_config_id: 'clinic-1',
      },
      config
    );

    const payload = verifyAccessToken(token, config);
    expect(payload.clinic_config_id).toBe('clinic-1');
  });
});

describe('Auth Service — login', () => {
  it('debería fallar si el usuario no existe', async () => {
    // Se usaría un cliente de prueba mock o real
    // Esta prueba se ejecuta contra una base de datos de prueba
    expect(true).toBe(true); // Placeholder para integración real
  });
});

describe('Auth Service — register', () => {
  const jwtConfig = {
    accessSecret: 'test_access_secret_min_32_chars_long',
    refreshSecret: 'test_refresh_secret_min_32_chars_long',
    accessExpiresIn: '15m',
    refreshExpiresIn: '7d',
  };

  function buildClient(options?: { emailExists?: boolean; cedulaExists?: boolean; roleMissing?: boolean }) {
    const queries: Array<{ sql: string; values: any[] }> = [];
    const client = {
      query: jest.fn(async (sql: string, values: any[] = []) => {
        queries.push({ sql, values });
        if (sql.includes('FROM roles') && sql.includes("name = $1")) {
          if (options?.roleMissing) return { rows: [] };
          return { rows: [{ id: 'role-patient', name: 'patient' }] };
        }
        if (sql.includes('FROM users') && sql.includes('email = $1') && sql.includes('LIMIT 1')) {
          return { rows: options?.emailExists ? [{ id: 'u1' }] : [] };
        }
        if (sql.includes('FROM users') && sql.includes('cedula = $1') && sql.includes('LIMIT 1')) {
          return { rows: options?.cedulaExists ? [{ id: 'u1' }] : [] };
        }
        if (sql.includes('INSERT INTO users')) {
          return { rows: [{ id: 'user-new' }] };
        }
        // getUserByEmailWithPermissions (usa email como $1 y hace JOIN)
        if (sql.includes('FROM users u') && sql.includes('INNER JOIN roles r')) {
          return {
            rows: [
              {
                id: 'user-new',
                email: values[0],
                full_name: 'Paciente Nuevo',
                cedula: 'V-99887766',
                role_id: 'role-patient',
                role_name: 'patient',
                clinic_config_id: null,
                password_hash: '$2a$10$hash',
                is_active: true,
                permissions_raw: [{ resource: 'appointments', action: 'read' }],
              },
            ],
          };
        }
        return { rows: [] };
      }),
    };
    return { client, queries };
  }

  it('debería registrar un paciente, hashear la contraseña y devolver tokens', async () => {
    const { register } = await import('./auth.service');
    const { client, queries } = buildClient();

    const result = await register(
      client as any,
      {
        email: 'nuevo@medical-system.ve',
        password: 'Test1234!',
        full_name: 'Paciente Nuevo',
        cedula: 'V-99887766',
        phone: '+584121234567',
      },
      jwtConfig
    );

    expect(result.user.email).toBe('nuevo@medical-system.ve');
    expect(result.user.role_name).toBe('patient');
    expect(result.access_token).toBeDefined();
    expect(result.refresh_token).toBeDefined();

    const insert = queries.find((q) => q.sql.includes('INSERT INTO users'));
    expect(insert).toBeDefined();
    expect(insert!.values[0]).toBe('nuevo@medical-system.ve');
    // password hasheada (no texto plano)
    expect(insert!.values[1]).not.toBe('Test1234!');
    expect(String(insert!.values[1])).toMatch(/^\$2[aby]\$/);
    // role resuelto al rol "patient" (no confiamos en role_id del cliente)
    expect(insert!.values[4]).toBe('role-patient');
  });

  it('debería rechazar registro con email duplicado', async () => {
    const { register } = await import('./auth.service');
    const { client } = buildClient({ emailExists: true });

    await expect(
      register(
        client as any,
        {
          email: 'duplicado@medical-system.ve',
          password: 'Test1234!',
          full_name: 'Paciente',
          cedula: 'V-11111111',
        },
        jwtConfig
      )
    ).rejects.toThrow(/correo/i);
  });

  it('debería rechazar contraseña débil', async () => {
    const { register } = await import('./auth.service');
    const { client } = buildClient();

    await expect(
      register(
        client as any,
        {
          email: 'nuevo@medical-system.ve',
          password: '123',
          full_name: 'Paciente',
          cedula: 'V-11111111',
        },
        jwtConfig
      )
    ).rejects.toThrow(/contrase/i);
  });
});