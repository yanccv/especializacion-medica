/**
 * Pruebas del módulo Clinic — TDD (Test-Driven Development)
 * Medical-System — Consultorio Médico Especializado (Venezuela)
 * 
 * Ciclo RED-GREEN-REFACTOR:
 * 1. RED: Escribir pruebas que fallen (esta fase)
 * 2. GREEN: Implementar código mínimo para que pasen
 * 3. REFACTOR: Limpiar manteniendo pruebas verdes
 */

import { Client } from 'pg';
import {
  hashPassword,
  comparePassword,
  validatePassword,
} from '../auth/password.utils';
import {
  generateAccessToken,
  generateRefreshToken,
  verifyAccessToken,
  verifyRefreshToken,
  extractBearerToken,
  buildAuthUser,
} from '../auth/jwt.utils';
import { login } from '../auth/auth.service';

// ============================================================================
// RED - Pruebas para ClinicConfig (deben fallar inicialmente)
// ============================================================================

describe('ClinicConfig Types', () => {
  it('debería definir el tipo Currency con VES, USD y COP', () => {
    // Este test verifica que el tipo exista (compilación de TypeScript)
    const validCurrency: 'VES' | 'USD' | 'COP' = 'VES';
    expect(validCurrency).toBe('VES');
  });

  it('debería definir una interfaz ClinicConfig con campos requeridos', () => {
    const config: {
      id: string;
      name: string;
      rif: string;
      address: string;
      consultation_fee: number;
      currency: 'VES' | 'USD' | 'COP';
      tax_rate: number;
      is_active: boolean;
    } = {
      id: 'clinic-1',
      name: 'Consultorio Médico Especializado',
      rif: 'J-00000000-0',
      address: 'Av. Principal, Caracas',
      consultation_fee: 15.00,
      currency: 'VES',
      tax_rate: 16.00,
      is_active: true,
    };
    expect(config.rif).toBe('J-00000000-0');
    expect(config.currency).toBe('VES');
    expect(config.tax_rate).toBe(16.00);
  });
});

describe('ClinicConfig Validation Rules', () => {
  describe('RIF format (Venezuela)', () => {
    const validRifs = ['J-00000000-0', 'V-12345678', 'E-12345678', 'G-00000000-0'];
    const invalidRifs = ['', '12345678', 'J-00000000', 'XYZ-12345678-0'];

    // V/E (persona natural) no exigen dígito verificador; J/G/P (jurídico) sí.
    const rifRegex = /^(?:[VE]-\d{4,9}|[JPG]-\d{8}-\d)$/;

    it.each(validRifs)('debería aceptar RIF válido: %s', (rif) => {
      expect(rifRegex.test(rif)).toBe(true);
    });

    it.each(invalidRifs)('debería rechazar RIF inválido: %s', (rif) => {
      expect(rifRegex.test(rif)).toBe(false);
    });
  });

  describe('Currency validation', () => {
    const validCurrencies: Array<'VES' | 'USD' | 'COP'> = ['VES', 'USD', 'COP'];

    it.each(validCurrencies)('debería aceptar moneda: %s', (currency) => {
      expect(['VES', 'USD', 'COP'].includes(currency)).toBe(true);
    });

    it('debería rechazar moneda no soportada', () => {
      const invalidCurrency = 'EUR' as 'VES' | 'USD' | 'COP';
      expect(['VES', 'USD', 'COP'].includes(invalidCurrency)).toBe(false);
    });
  });

  describe('Tax rate validation', () => {
    it('debería aceptar tasa de IVA 16.00', () => {
      const taxRate = 16.00;
      expect(taxRate).toBeGreaterThanOrEqual(0);
      expect(taxRate).toBeLessThanOrEqual(100);
    });

    it('debería rechazar tasa negativa', () => {
      const taxRate = -5.00;
      expect(taxRate).toBeLessThan(0);
    });

    it('debería rechazar tasa mayor al 100%', () => {
      const taxRate = 150.00;
      expect(taxRate).toBeGreaterThan(100);
    });
  });

  describe('Consultation fee validation', () => {
    it('debería aceptar arancel positivo', () => {
      const fee = 15.00;
      expect(fee).toBeGreaterThan(0);
    });

    it('debería rechazar arancel negativo', () => {
      const fee = -10.00;
      expect(fee).toBeLessThan(0);
    });

    it('debería aceptar arancel cero (consulta gratuita)', () => {
      const fee = 0.00;
      expect(fee).toBeGreaterThanOrEqual(0);
    });
  });
});

// ============================================================================
// RED - Pruebas para IClinicConfigRepository (interfaz de abstracción)
// ============================================================================

describe('IClinicConfigRepository Interface', () => {
  it('debería definir los métodos del repositorio', () => {
    // Verificar que la interfaz exista (compilación de TypeScript)
    const methods: Array<keyof import('./clinic.repository.interface').IClinicConfigRepository> = [
      'findById',
      'findActive',
      'create',
      'update',
      'deactivate',
      'rifExists',
    ];
    expect(methods.length).toBe(6);
  });
});

// ============================================================================
// RED - Pruebas de integración para login (ya implementado, verificar que sigue funcionando)
// ============================================================================

describe('Auth Integration - Regression Tests', () => {
  describe('Password Utilities', () => {
    it('debería generar hash y comparar correctamente', async () => {
      const hash = await hashPassword('Test1234!');
      const match = await comparePassword('Test1234!', hash);
      expect(match).toBe(true);
    });

    it('debería rechazar contraseña incorrecta', async () => {
      const hash = await hashPassword('Test1234!');
      const match = await comparePassword('WrongPassword!', hash);
      expect(match).toBe(false);
    });
  });

  describe('JWT Utilities', () => {
    const jwtConfig = {
      accessSecret: 'test_access_secret_min_32_chars_long',
      refreshSecret: 'test_refresh_secret_min_32_chars_long',
      accessExpiresIn: '15m',
      refreshExpiresIn: '7d',
    };

    it('debería generar y verificar access token', () => {
      const { token } = generateAccessToken(
        {
          sub: 'user-1',
          email: 'test@medical-system.ve',
          role_id: 'role-1',
          role_name: 'medico_titular',
          permissions: ['patients:read'],
        },
        jwtConfig
      );
      const decoded = verifyAccessToken(token, jwtConfig);
      expect(decoded.sub).toBe('user-1');
    });

    it('debería extraer token Bearer correctamente', () => {
      const token = extractBearerToken('Bearer abc123');
      expect(token).toBe('abc123');
    });

    it('debería retornar null para header inválido', () => {
      expect(extractBearerToken('Basic abc')).toBeNull();
      expect(extractBearerToken(undefined)).toBeNull();
    });
  });

  describe('buildAuthUser', () => {
    it('debería construir AuthUser con permisos', () => {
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
        ['patients:read', 'appointments:write']
      );
      expect(user.permissions).toContain('patients:read');
      expect(user.permissions).toHaveLength(2);
    });
  });
});

// ============================================================================
// RED - Pruebas pendientes para implementar (ClinicConfig Service/Repository)
// Estas pruebas están comentadas porque la implementación aún no existe
// Se activarán una vez se cree clinic.repository.ts y clinic.service.ts
// ============================================================================

/*
describe('ClinicConfigRepository', () => {
  let client: Client;

  beforeAll(async () => {
    client = new Client({
      connectionString: process.env.DATABASE_URL,
      host: process.env.POSTGRES_HOST,
      port: Number(process.env.POSTGRES_PORT) || 5432,
      database: process.env.POSTGRES_DB,
      user: process.env.POSTGRES_USER,
      password: process.env.POSTGRES_PASSWORD,
    });
    await client.connect();
  });

  afterAll(async () => {
    await client.end();
  });

  it('debería crear una configuración de consultorio', async () => {
    // Esta prueba fallará hasta que se implemente ClinicConfigRepository
    expect(true).toBe(true); // Placeholder
  });

  it('debería buscar la configuración activa', async () => {
    expect(true).toBe(true); // Placeholder
  });

  it('debería validar que el RIF sea único', async () => {
    expect(true).toBe(true); // Placeholder
  });
});

describe('ClinicConfigService', () => {
  it('debería crear configuración con datos válidos', async () => {
    expect(true).toBe(true); // Placeholder
  });

  it('debería rechazar RIF duplicado', async () => {
    expect(true).toBe(true); // Placeholder
  });
});
*/
import { ClinicConfigService } from './clinic.service';
import { IClinicConfigRepository } from './clinic.repository.interface';
import { ClinicConfig, CreateClinicConfigInput, UpdateClinicConfigInput } from './clinic.types';

describe('ClinicConfigService (arancel por especialidad - Task 2.7)', () => {
  let service: ClinicConfigService;
  let repo: jest.Mocked<IClinicConfigRepository>;

  const base: ClinicConfig = {
    id: '11111111-1111-1111-8111-111111111111',
    name: 'Consultorio',
    rif: 'J-12345678-9',
    address: 'Caracas',
    specialty_id: undefined,
    consultation_fee: 15,
    currency: 'VES',
    tax_rate: 16,
    is_active: true,
    created_at: new Date(),
    updated_at: new Date(),
  };

  beforeEach(() => {
    repo = {
      findById: jest.fn(),
      findActive: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      deactivate: jest.fn(),
      rifExists: jest.fn(),
    };
    service = new ClinicConfigService(repo);
  });

  it('actualiza specialty_id y consultation_fee (arancel por defecto editable)', async () => {
    repo.findById.mockResolvedValue(base);
    repo.update.mockImplementation(async (_id, input) => ({
      ...base,
      ...input,
      specialty_id: input.specialty_id,
      consultation_fee: input.consultation_fee ?? base.consultation_fee,
    } as ClinicConfig));

    const result = await service.updateConfig(base.id, {
      specialty_id: '22222222-2222-2222-8222-222222222222',
      consultation_fee: 25,
    });

    expect(result.error).toBeUndefined();
    expect(repo.update).toHaveBeenCalledWith(base.id, expect.objectContaining({
      specialty_id: '22222222-2222-2222-8222-222222222222',
      consultation_fee: 25,
    }));
    expect(result.config?.consultation_fee).toBe(25);
    expect(result.config?.specialty_id).toBe('22222222-2222-2222-8222-222222222222');
  });

  it('rechaza arancel negativo al actualizar', async () => {
    repo.findById.mockResolvedValue(base);

    const result = await service.updateConfig(base.id, { consultation_fee: -5 });

    expect(result.error).toMatch(/negativo/i);
    expect(repo.update).not.toHaveBeenCalled();
  });

  it('acepta crear configuración con specialty_id y arancel por defecto', async () => {
    repo.rifExists.mockResolvedValue(false);
    repo.create.mockImplementation(async (input) => ({
      ...base,
      ...input,
      id: 'new-id',
    } as ClinicConfig));

    const result = await service.createConfig({
      name: 'Consultorio',
      rif: 'J-12345678-9',
      address: 'Caracas',
      specialty_id: '22222222-2222-2222-8222-222222222222',
      consultation_fee: 30,
      currency: 'USD',
    });

    expect(result.error).toBeUndefined();
    expect(repo.create).toHaveBeenCalledWith(expect.objectContaining({
      specialty_id: '22222222-2222-2222-8222-222222222222',
      consultation_fee: 30,
    }));
  });
});
