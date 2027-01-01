/**
 * Pruebas de integración end-to-end
 * Medical-System — Consultorio Médico Especializado (Venezuela)
 * 
 * Estas pruebas verifican el flujo completo del sistema:
 * 1. Configuración del consultorio
 * 2. Registro y login de usuario
 * 3. Creación de paciente
 * 4. Creación de cita
 * 5. Creación de consulta clínica
 * 6. Creación de factura
 * 7. Envío de notificación
 * 
 * Principio TDD: Pruebas de integración que verifican el flujo completo.
 */

import { Pool } from 'pg';
import bcrypt from 'bcryptjs';
import * as fs from 'fs';
import * as path from 'path';
import {
  generateAccessToken,
  generateRefreshToken,
  verifyAccessToken,
} from '../auth/jwt.utils';
import { hashPassword } from '../auth/password.utils';

// Configuración de prueba
const TEST_CLINIC = {
  name: 'Consultorio Médico Prueba',
  rif: 'J-00000000-1',
  address: 'Av. Principal, Caracas',
  specialty_id: null, // Se creará después
  consultation_fee: 15.00,
  currency: 'VES' as const,
  tax_rate: 16.00,
};

const TEST_USER = {
  email: 'e2e-admin@medical-system.ve',
  password: 'Test1234!',
  full_name: 'Administrador Sistema',
  cedula: 'V-12345678',
  role_name: 'administrador',
};

const TEST_PATIENT = {
  cedula_type: 'V' as const,
  cedula_number: '12345678',
  first_name: 'Juan',
  last_name: 'Pérez',
  birth_date: '1985-03-15',
  phone: '0212-5551234',
  whatsapp: '+584121234567',
  email: 'juan.perez@email.com',
  address: 'Urbanización Los Ruices, Caracas',
  ivss_number: '12345678',
  consent_data_processing: true,
  consent_marketing: false,
  consent_whatsapp: true,
};

const TEST_APPOINTMENT = {
  type: 'first_visit' as const,
  reason: 'Consulta de medicina general',
  price: 15.00,
  currency: 'VES' as const,
  duration_min: 30,
};

const TEST_CONSULTATION = {
  chief_complaint: 'Dolor de cabeza persistente',
  history_present_illness: 'Paciente refiere cefalea de 3 días de evolución',
  treatment_plan: 'Paracetamol 500mg cada 8 horas',
  medical_leave_days: 1,
};

// Las pruebas de integración solo se ejecutan con una BD de prueba disponible.
const RUN_DB_TESTS = process.env.RUN_DB_TESTS === 'true';
const describeDb = RUN_DB_TESTS ? describe : describe.skip;

// Helper para obtener el pool de pruebas
let pool: Pool;

async function ensureSchema(): Promise<void> {
  const result = await pool.query(
    `SELECT to_regclass('public.users') AS table_name`
  );

  if (result.rows[0].table_name) {
    return;
  }

  const migrationPath = path.resolve(
    __dirname,
    '../../../migrations/001_initial_schema.sql'
  );
  const schemaSql = fs.readFileSync(migrationPath, 'utf-8');
  await pool.query(schemaSql);

  // Correlativo automático de facturas (migración 005, idempotente)
  const sequencePath = path.resolve(
    __dirname,
    '../../../migrations/005_invoice_number_sequence.sql'
  );
  await pool.query(fs.readFileSync(sequencePath, 'utf-8'));

  // Asegurar columnas de pagos multi-método (migración 017, idempotente)
  const paymentsMigrationPath = path.resolve(
    __dirname,
    '../../../migrations/017_payments_multi_method.sql'
  );
  await pool.query(fs.readFileSync(paymentsMigrationPath, 'utf-8'));

  const servicesAndTaxesPath = path.resolve(
    __dirname,
    '../../../migrations/018_medical_services_and_tax_rates.sql'
  );
  await pool.query(fs.readFileSync(servicesAndTaxesPath, 'utf-8'));

  const whatsappPath = path.resolve(
    __dirname,
    '../../../migrations/019_whatsapp_business_config.sql'
  );
  await pool.query(fs.readFileSync(whatsappPath, 'utf-8'));

  const displayCurrenciesPath = path.resolve(
    __dirname,
    '../../../migrations/020_invoice_display_currencies.sql'
  );
  await pool.query(fs.readFileSync(displayCurrenciesPath, 'utf-8'));

  const reminderTemplatesPath = path.resolve(
    __dirname,
    '../../../migrations/021_specialty_reminder_templates.sql'
  );
  await pool.query(fs.readFileSync(reminderTemplatesPath, 'utf-8'));
}

async function cleanBusinessData(): Promise<void> {
  // Orden inverso a las dependencias FK. No se tocan roles/permissions para
  // preservar los seeds del sistema si la BD de prueba ya los tiene.
  const tables = [
    'audit_logs',
    'notification_logs',
    'prescription_items',
    'prescriptions',
    'payments',
    'invoice_tax_lines',
    'invoice_items',
    'medical_services',
    'tax_rates',
    'seniat_authorization_logs',
    'invoices',
    'invoice_series',
    'consultation_diagnoses',
    'consultations',
    'clinic_consultation_templates',
    'appointments',
    'patients',
    'users',
    'clinic_config',
  ];

  for (const table of tables) {
    try {
      await pool.query(`DELETE FROM ${table}`);
    } catch (error: any) {
      // 42P01 = undefined_table (tabla no incluida en esta versión del esquema)
      if (error.code !== '42P01') {
        throw error;
      }
    }
  }
}

beforeAll(async () => {
  if (!RUN_DB_TESTS) {
    return;
  }

  // Regla permanente (AGENTS.md): los datos de medical_vital deben conservarse.
  // cleanBusinessData() borra todas las tablas de negocio, por lo que solo se
  // permite contra una BD de prueba aislada (*_test) o con autorización explícita.
  const dbName = process.env.POSTGRES_DB || 'medical_vital_test';
  if (!dbName.endsWith('_test') && process.env.ALLOW_DESTRUCTIVE_DB_TESTS !== 'true') {
    throw new Error(
      `RUN_DB_TESTS=true está bloqueado contra la base de datos "${dbName}" porque limpia los datos de negocio. ` +
        `Use una BD *_test o establezca ALLOW_DESTRUCTIVE_DB_TESTS=true explícitamente tras respaldar los datos.`
    );
  }

  pool = new Pool({
    host: process.env.POSTGRES_HOST || 'localhost',
    port: parseInt(process.env.POSTGRES_PORT || '5432', 10),
    database: dbName,
    user: process.env.POSTGRES_USER || 'postgres',
    password: process.env.POSTGRES_PASSWORD || 'postgres',
  });

  await ensureSchema();
  await cleanBusinessData();
});

afterAll(async () => {
  if (pool) {
    await pool.end();
  }
});

describeDb('Integración End-to-End: Flujo completo del consultorio', () => {
  let clinicId: string;
  let roleId: string;
  let userId: string;
  let accessToken: string;
  let patientId: string;
  let appointmentId: string;
  let consultationId: string;
  let invoiceId: string;
  let invoiceNumber: string;

  // ============================================================================
  // Paso 1: Configuración del consultorio
  // ============================================================================
  it('debería crear la configuración del consultorio', async () => {
    const result = await pool.query(
      `INSERT INTO clinic_config (
        name, rif, address, city, state, phone, whatsapp, email,
        consultation_fee, currency, tax_rate, mpps_registration,
        license_number, establishment_code, point_of_sale, is_active
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16)
      RETURNING id`,
      [
        TEST_CLINIC.name,
        TEST_CLINIC.rif,
        TEST_CLINIC.address,
        'Caracas',
        'Distrito Capital',
        '0212-5550000',
        '+582125550000',
        'consultorio@medical-system.ve',
        TEST_CLINIC.consultation_fee,
        TEST_CLINIC.currency,
        TEST_CLINIC.tax_rate,
        'MPPS-001234',
        'LIC-567890',
        '001',
        '001',
        true,
      ]
    );

    expect(result.rows.length).toBe(1);
    clinicId = result.rows[0].id;
    expect(clinicId).toBeDefined();
  });

  // ============================================================================
  // Paso 2: Crear rol y usuario administrador
  // ============================================================================
  it('debería crear un rol de administrador y un usuario', async () => {
    // Crear rol
    const roleResult = await pool.query(
      `INSERT INTO roles (name, description, is_system)
       VALUES ($1, $2, $3)
       ON CONFLICT (name) DO UPDATE
         SET description = EXCLUDED.description,
             is_system = EXCLUDED.is_system
       RETURNING id`,
      ['administrador', 'Configuración general y gestión de usuarios', true]
    );
    roleId = roleResult.rows[0].id;

    // Crear usuario con contraseña hasheada
    const passwordHash = await hashPassword(TEST_USER.password);
    const userResult = await pool.query(
      `INSERT INTO users (
        email, password_hash, full_name, cedula, role_id,
        clinic_config_id, time_zone, is_active
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
      RETURNING id, role_id`,
      [
        TEST_USER.email,
        passwordHash,
        TEST_USER.full_name,
        TEST_USER.cedula,
        roleId,
        clinicId,
        'America/Caracas',
        true,
      ]
    );

    expect(userResult.rows.length).toBe(1);
    userId = userResult.rows[0].id;
    expect(userId).toBeDefined();
  });

  // ============================================================================
  // Paso 3: Autenticación (login)
  // ============================================================================
  it('debería autenticar al usuario y generar tokens JWT', async () => {
    // Buscar el usuario para verificar contraseña
    const userResult = await pool.query(
      `SELECT u.id, u.email, u.password_hash, u.role_id, r.name AS role_name,
              u.clinic_config_id
       FROM users u
       INNER JOIN roles r ON u.role_id = r.id
       WHERE u.email = $1 AND u.deleted_at IS NULL`,
      [TEST_USER.email]
    );

    expect(userResult.rows.length).toBe(1);
    const user = userResult.rows[0];

    // Verificar contraseña
    const passwordMatch = await bcrypt.compare(TEST_USER.password, user.password_hash);
    expect(passwordMatch).toBe(true);

    // Generar tokens JWT
    const config = {
      accessSecret: process.env.JWT_ACCESS_SECRET || 'test_access_secret_min_32_chars_long',
      refreshSecret: process.env.JWT_REFRESH_SECRET || 'test_refresh_secret_min_32_chars_long',
      accessExpiresIn: '15m',
      refreshExpiresIn: '7d',
    };

    const { token: accessTokenGenerated } = generateAccessToken(
      {
        sub: user.id,
        email: user.email,
        role_id: user.role_id,
        role_name: user.role_name,
        permissions: ['users:read', 'users:write', 'patients:read', 'patients:write',
          'appointments:read', 'appointments:write', 'consultations:read', 'consultations:write',
          'invoices:read', 'invoices:write', 'invoices:send_seniat', 'clinic_config:read',
          'clinic_config:write', 'audit_logs:read', 'notifications:read', 'notifications:write'],
      },
      config
    );

    accessToken = accessTokenGenerated;
    expect(accessToken).toBeDefined();

    // Verificar que el token se puede decodificar
    const decoded = verifyAccessToken(accessToken, config);
    expect(decoded.sub).toBe(user.id);
    expect(decoded.email).toBe(user.email);
  });

  // ============================================================================
  // Paso 4: Crear paciente
  // ============================================================================
  it('debería crear un paciente con cédula venezolana', async () => {
    const result = await pool.query(
      `INSERT INTO patients (
        cedula_type, cedula_number, first_name, last_name,
        birth_date, gender, blood_type, phone, whatsapp, email, address,
        state, city, parish, ivss_number, emergency_contact_name,
        emergency_contact_phone, allergies, chronic_conditions,
        current_medications, consent_data_processing, consent_marketing,
        consent_whatsapp, created_by
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12,
              $13, $14, $15, $16, $17, $18, $19, $20, $21, $22, $23, $24)
      RETURNING id, cedula`,
      [
        TEST_PATIENT.cedula_type,
        TEST_PATIENT.cedula_number,
        TEST_PATIENT.first_name,
        TEST_PATIENT.last_name,
        TEST_PATIENT.birth_date,
        'M',
        'O+',
        TEST_PATIENT.phone,
        TEST_PATIENT.whatsapp,
        TEST_PATIENT.email,
        TEST_PATIENT.address,
        'Distrito Capital',
        'Caracas',
        'Los Ruices',
        TEST_PATIENT.ivss_number,
        'María Pérez',
        '+584121234568',
        'Ninguna',
        'Hipertensión',
        'Ninguno',
        TEST_PATIENT.consent_data_processing,
        TEST_PATIENT.consent_marketing,
        TEST_PATIENT.consent_whatsapp,
        userId,
      ]
    );

    expect(result.rows.length).toBe(1);
    patientId = result.rows[0].id;
    expect(patientId).toBeDefined();
    expect(result.rows[0].cedula).toBe('V-12345678');
  });

  // ============================================================================
  // Paso 5: Crear cita
  // ============================================================================
  it('debería crear una cita para el paciente', async () => {
    const appointmentDate = new Date('2026-12-15T10:00:00-04:00');

    const result = await pool.query(
      `INSERT INTO appointments (
        patient_id, doctor_id, specialty_id, appointment_date,
        duration_min, type, status, reason, price, currency
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
      RETURNING id`,
      [
        patientId,
        userId,
        null,
        appointmentDate.toISOString(),
        TEST_APPOINTMENT.duration_min,
        TEST_APPOINTMENT.type,
        'scheduled',
        TEST_APPOINTMENT.reason,
        TEST_APPOINTMENT.price,
        TEST_APPOINTMENT.currency,
      ]
    );

    expect(result.rows.length).toBe(1);
    appointmentId = result.rows[0].id;
    expect(appointmentId).toBeDefined();
  });

  // ============================================================================
  // Paso 6: Crear consulta clínica
  // ============================================================================
  it('debería crear una consulta clínica vinculada a la cita', async () => {
    const result = await pool.query(
      `INSERT INTO consultations (
        appointment_id, patient_id, doctor_id, consultation_date,
        chief_complaint, history_present_illness, treatment_plan,
        medical_leave_days, signed
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
      RETURNING id`,
      [
        appointmentId,
        patientId,
        userId,
        new Date('2026-12-15T10:30:00-04:00').toISOString(),
        TEST_CONSULTATION.chief_complaint,
        TEST_CONSULTATION.history_present_illness,
        TEST_CONSULTATION.treatment_plan,
        TEST_CONSULTATION.medical_leave_days,
        false,
      ]
    );

    expect(result.rows.length).toBe(1);
    consultationId = result.rows[0].id;
    expect(consultationId).toBeDefined();
  });

  // ============================================================================
  // Paso 7: Crear factura
  // ============================================================================
  it('debería crear una factura vinculada a la consulta', async () => {
    const result = await pool.query(
      `INSERT INTO invoices (
        invoice_number,
        appointment_id, consultation_id, patient_id, user_id,
        rif_issuer, rif_customer, customer_name, customer_address,
        issue_date, subtotal, tax_rate, tax_amount, retention_amount,
        total, currency, payment_method, status
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18)
      RETURNING id, invoice_number, total`,
      [
        'A-00000001',
        appointmentId,
        consultationId,
        patientId,
        userId,
        TEST_CLINIC.rif,
        `${TEST_PATIENT.cedula_type}-${TEST_PATIENT.cedula_number}`,
        `${TEST_PATIENT.first_name} ${TEST_PATIENT.last_name}`,
        TEST_PATIENT.address,
        new Date('2026-12-15T11:00:00-04:00').toISOString(),
        15.00,
        16.00,
        2.40,
        0.00,
        17.40,
        'VES',
        'cash',
        'draft',
      ]
    );

    expect(result.rows.length).toBe(1);
    invoiceId = result.rows[0].id;
    invoiceNumber = result.rows[0].invoice_number;
    expect(invoiceId).toBeDefined();
    expect(Number(result.rows[0].total)).toBe(17.40);
    expect(result.rows[0].invoice_number).toMatch(/^[A-Z]-\d+$/);
  });

  // ============================================================================
  // Paso 8: Autorizar factura ante SENIAT (simulado)
  // ============================================================================
  it('debería autorizar la factura ante el SENIAT y guardar qr_data', async () => {
    const { InvoiceRepository } = await import('../invoices/invoices.repository');
    const { InvoiceService } = await import('../invoices/invoices.service');
    const service = new InvoiceService(new InvoiceRepository(pool));

    const authorized = await service.authorizeWithSeniat(
      invoiceId,
      'AUT-20261215-001',
      'CTRL-20261215-001',
      new Date('2026-12-15T11:05:00-04:00')
    );

    expect(authorized.error).toBeUndefined();
    expect(authorized.invoice?.status).toBe('authorized');
    expect(authorized.invoice?.seniat_control_code).toBe('CTRL-20261215-001');

    const result = await pool.query(
      `SELECT status, seniat_authorization_number, seniat_control_code, qr_data
       FROM invoices WHERE id = $1`,
      [invoiceId]
    );

    expect(result.rows.length).toBe(1);
    expect(result.rows[0].status).toBe('authorized');
    expect(result.rows[0].seniat_authorization_number).toBe('AUT-20261215-001');
    expect(result.rows[0].seniat_control_code).toBe('CTRL-20261215-001');
    expect(result.rows[0].qr_data).toContain('SENIAT-FE');
    expect(result.rows[0].qr_data).toContain('CODIGO_CONTROL=CTRL-20261215-001');
  });

  // ============================================================================
  // Paso 8b: Registro de pagos multi-método (parcial + conversión de divisas)
  // ============================================================================
  it('debería registrar pagos parciales en efectivo y USD hasta saldar la factura', async () => {
    const { InvoiceRepository } = await import('../invoices/invoices.repository');
    const { InvoiceService } = await import('../invoices/invoices.service');
    const service = new InvoiceService(new InvoiceRepository(pool));

    const first = await service.recordPayment(invoiceId, 10, 'cash', 'EF-001');
    expect(first.error).toBeUndefined();
    expect(first.invoice?.status).toBe('partial');
    expect(first.invoice?.paid_amount).toBe(10);
    expect(first.invoice?.balance_due).toBe(7.40);
    expect(first.payment?.method).toBe('cash');
    expect(first.payment?.reference).toBe('EF-001');

    const second = await service.recordPayment(invoiceId, 0.20, 'usd_cash', 'USD-001', {
      currency: 'USD',
      exchange_rate: 37,
      notes: 'Abono en dólares',
    });
    expect(second.error).toBeUndefined();
    expect(second.invoice?.status).toBe('paid');
    expect(second.invoice?.paid_amount).toBe(17.40);
    expect(second.invoice?.balance_due).toBe(0);
    expect(second.payment?.amount_in_invoice_currency).toBe(7.40);
    expect(second.payment?.currency).toBe('USD');

    const history = await service.getInvoicePayments(invoiceId);
    expect(history.error).toBeUndefined();
    expect(history.payments).toHaveLength(2);

    const overpay = await service.recordPayment(invoiceId, 1, 'cash');
    expect(overpay.error).toMatch(/ya está pagada/i);
  });

  // ============================================================================
  // Paso 8c: Reportes de recaudación y exportación CSV
  // ============================================================================
  it('debería generar el reporte de recaudación y exportarlo a CSV', async () => {
    const { ReportsRepository } = await import('../reports/reports.repository');
    const { ReportsService } = await import('../reports/reports.service');
    const reportsService = new ReportsService(new ReportsRepository(pool));

    const result = await reportsService.getCollectionReport({ group_by: 'day' });
    expect(result.error).toBeUndefined();
    expect(result.report?.summary.total_collected).toBe(17.40);
    expect(result.report?.summary.payments_count).toBe(2);
    expect(result.report?.summary.invoices_paid_count).toBe(1);
    expect(result.report?.by_method.some((m) => m.method === 'usd_cash')).toBe(true);
    expect(result.report?.series.length).toBe(1);

    const filtered = await reportsService.getCollectionReport({ currency: 'USD', group_by: 'month' });
    expect(filtered.report?.summary.total_collected).toBe(0);

    const exported = await reportsService.exportCollectionReportCsv({});
    expect(exported.error).toBeUndefined();
    expect(exported.csv).toContain('A-00000001');
    expect(exported.csv).toContain('invoice_number');
  });

  // ============================================================================
  // Paso 8d: Trazabilidad de autorizaciones SENIAT
  // ============================================================================
  it('debería consultar la trazabilidad de autorizaciones SENIAT con filtros y detalle', async () => {
    const { SeniatAuthorizationLogRepository } = await import(
      '../invoices/seniat-authorization-log.repository'
    );
    const { SeniatTraceabilityService } = await import(
      '../invoices/seniat-traceability.service'
    );
    const repo = new SeniatAuthorizationLogRepository(pool);
    const service = new SeniatTraceabilityService(repo);

    await repo.create({
      invoiceId,
      requestXml: '<FacturaElectronica><Prueba/></FacturaElectronica>',
      responseXml: '<RespuestaSENIAT ok="1"/>',
      statusCode: 200,
      responseStatus: 'accepted',
      authorizationNumber: 'AUT-20261215-001',
      controlCode: 'CTRL-20261215-001',
      authorizedAt: new Date('2026-12-15T11:05:00-04:00'),
    });
    await repo.create({
      invoiceId,
      requestXml: '<FacturaElectronica/>',
      responseXml: '<Error>RIF inválido</Error>',
      statusCode: 422,
      responseStatus: 'rejected',
      errorMessage: 'RIF del emisor inválido',
    });

    const perInvoice = await service.getInvoiceLogs(invoiceId);
    expect(perInvoice.error).toBeUndefined();
    expect(perInvoice.logs).toHaveLength(2);
    expect(perInvoice.logs[0]).not.toHaveProperty('request_xml');
    expect(perInvoice.logs.some((l) => l.response_status === 'accepted')).toBe(true);

    const withXml = await service.getInvoiceLogs(invoiceId, true);
    expect(withXml.logs.some((l) => l.request_xml?.includes('FacturaElectronica'))).toBe(true);

    const global = await service.getLogs({ invoice_number: 'A-00000001', limit: 10 });
    expect(global.error).toBeUndefined();
    expect(global.total).toBe(2);
    expect(global.summary).toEqual({
      total: 2,
      accepted: 1,
      rejected: 1,
      error: 0,
      success_rate: 50,
    });

    const rejected = await service.getLogs({ status: 'rejected' });
    expect(rejected.total).toBe(1);
    expect(rejected.logs[0].error_message).toBe('RIF del emisor inválido');

    const detail = await service.getLogById(rejected.logs[0].id);
    expect(detail.log?.response_xml).toContain('RIF inválido');
  });

  // ============================================================================
  // Paso 8e: Servicios médicos y tasas IVA/ISLR con vigencias
  // ============================================================================
  it('debería gestionar tasas IVA/ISLR por vigencia y servicios médicos con IVA incluido', async () => {
    const { TaxRateRepository } = await import('../tax-rates/tax-rates.repository');
    const { TaxRateService } = await import('../tax-rates/tax-rates.service');
    const { MedicalServiceRepository } = await import('../medical-services/medical-services.repository');
    const { MedicalServiceService } = await import('../medical-services/medical-services.service');
    const { InvoiceRepository } = await import('../invoices/invoices.repository');
    const { InvoiceService } = await import('../invoices/invoices.service');

    const taxRepo = new TaxRateRepository(pool);
    const taxService = new TaxRateService(taxRepo);

    const ivaOld = await taxService.create({
      tax_type: 'IVA',
      percentage: 16,
      effective_from: '2020-01-01',
      effective_to: null,
    });
    expect(ivaOld.error).toBeUndefined();
    const ivaNew = await taxService.create({
      tax_type: 'IVA',
      percentage: 8,
      effective_from: '2026-01-01',
      effective_to: null,
    });
    expect(ivaNew.error).toBeUndefined();

    const closed = await taxRepo.findById(ivaOld.tax_rate!.id);
    expect(closed?.effective_to).toBe('2025-12-31');
    const activeIva = await taxRepo.findActive('IVA');
    expect(activeIva?.percentage).toBe(8);
    expect((await taxRepo.findActive('IVA', '2024-06-01'))?.percentage).toBe(16);

    const islr = await taxService.create({
      tax_type: 'ISLR',
      percentage: 3,
      effective_from: '2020-01-01',
      effective_to: null,
    });
    expect(islr.tax_rate?.tax_type).toBe('ISLR');
    expect((await taxService.list({ tax_type: 'ISLR' })).total).toBe(1);
    expect((await taxService.update(islr.tax_rate!.id, { effective_to: '2025-12-31' })).tax_rate?.effective_to)
      .toBe('2025-12-31');

    const serviceRepo = new MedicalServiceRepository(pool);
    const serviceService = new MedicalServiceService(serviceRepo);

    // Solo los usuarios con rol medico_titular pueden tener servicios médicos
    const nonTitular = await serviceService.create({
      doctor_id: userId,
      name: 'Servicio inválido',
      unit_price: 50,
      currency: 'VES',
      includes_iva: false,
    });
    expect(nonTitular.error).toContain('médico titular');
    expect(nonTitular.service).toBeUndefined();

    const titularRole = await pool.query(
      `INSERT INTO roles (name, description, is_system)
       VALUES ('medico_titular', 'Médico titular del consultorio', true)
       ON CONFLICT (name) DO UPDATE SET description = EXCLUDED.description
       RETURNING id`
    );
    const titularUser = await pool.query(
      `INSERT INTO users (email, password_hash, full_name, cedula, role_id, clinic_config_id, is_active)
       VALUES ($1, $2, $3, $4, $5, $6, TRUE)
       RETURNING id`,
      [
        'titular@medical-system.ve',
        await hashPassword(TEST_USER.password),
        'Dra. María López',
        '98765432',
        titularRole.rows[0].id,
        clinicId,
      ]
    );
    const doctorId = titularUser.rows[0].id;

    const created = await serviceService.create({
      doctor_id: doctorId,
      name: 'Consulta de control',
      unit_price: 108,
      currency: 'VES',
      includes_iva: true,
    });
    expect(created.error).toBeUndefined();
    expect(created.service?.includes_iva).toBe(true);
    expect((await serviceService.list({ doctor_id: doctorId })).services).toHaveLength(1);

    const invoiceService = new InvoiceService(new InvoiceRepository(pool));
    const invoiced = await invoiceService.createInvoice(
      {
        patient_id: patientId,
        customer_name: 'Juan Pérez',
        currency: 'VES',
        items: [
          {
            medical_service_id: created.service!.id,
            // Sin descripción: el servicio debe resolver autoritativamente el nombre
            quantity: 1,
            unit_price: 108,
            includes_iva: true,
          },
        ],
        retention_rate: 3,
      },
      userId,
      'J-00000000-0',
      8
    );
    expect(invoiced.error).toBeUndefined();
    expect(invoiced.invoice?.subtotal).toBe(100);
    expect(invoiced.invoice?.tax_amount).toBe(8);
    expect(invoiced.invoice?.retention_amount).toBe(3);
    expect(invoiced.invoice?.total).toBe(105);
    expect(invoiced.invoice?.items[0].medical_service_id).toBe(created.service!.id);
    expect(invoiced.invoice?.items[0].description).toBe(created.service!.name);

    expect((await serviceService.update(created.service!.id, { includes_iva: false })).service?.includes_iva)
      .toBe(false);
    expect((await serviceService.delete(created.service!.id)).success).toBe(true);
    expect((await taxService.delete(islr.tax_rate!.id)).success).toBe(true);
  });

  // ============================================================================
  // Paso 8e-2: Monedas configuradas para la factura física y tasas vigentes
  // ============================================================================
  it('debería mostrar el total de las facturas en las monedas configuradas y con tasa vigente', async () => {
    const { ClinicConfigRepository } = await import('../clinic/clinic.repository');
    const { ClinicConfigService } = await import('../clinic/clinic.service');
    const { CurrencyRateRepository } = await import('../currency-rates/currency-rates.repository');
    const { CurrencyRateService } = await import('../currency-rates/currency-rates.service');
    const { enrichInvoicesWithDisplayAmounts } = await import('../invoices/invoice-display-amounts.helper');
    const { generateInvoicePdf } = await import('../invoices/invoices.pdf');

    const clinicService = new ClinicConfigService(new ClinicConfigRepository(pool));
    const currencyRateService = new CurrencyRateService(new CurrencyRateRepository(pool));
    const active = await clinicService.getActiveConfig();
    expect(active.config).not.toBeNull();

    await clinicService.updateConfig(active.config!.id, {
      invoice_currencies: ['VES', 'USD'],
    });
    const today = new Date().toISOString().slice(0, 10);
    const rateResult = await currencyRateService.save({
      from_currency: 'USD',
      to_currency: 'VES',
      rate: 45,
      effective_date: today,
      source: 'BCV',
    });
    expect(rateResult.error).toBeUndefined();

    const req: any = {
      app: { locals: { clinicService, currencyRateService } },
    };
    const [enriched] = await enrichInvoicesWithDisplayAmounts(req, [
      { id: 'inv-display', currency: 'VES', total: 90, payments: [] },
    ]);
    expect(enriched.display_amounts.map((a) => a.currency)).toEqual(['VES', 'USD']);
    expect(enriched.display_amounts[0].amount).toBe(90);
    expect(enriched.display_amounts[1].amount).toBe(2);
    expect(enriched.display_amounts[1].source).toBe('inverse_currency_rate');

    const pdf = await generateInvoicePdf(
      {
        id: 'inv-display',
        invoice_number: 'A-DISPLAY',
        patient_id: 'pat-1',
        user_id: userId,
        rif_issuer: 'J-00000000-0',
        customer_name: 'Juan Pérez',
        issue_date: new Date(),
        subtotal: 90,
        tax_rate: 0,
        tax_amount: 0,
        retention_amount: 0,
        total: 90,
        currency: 'VES',
        status: 'draft',
        items: [],
        tax_lines: [],
        created_at: new Date(),
        updated_at: new Date(),
      },
      {},
      { displayAmounts: enriched.display_amounts }
    );
    const text = (pdf.toString('latin1').match(/<([0-9A-Fa-f]{2,})>/g) || [])
      .map((token) => Buffer.from(token.slice(1, -1), 'hex').toString('latin1'))
      .join('');
    expect(text).toContain('USD 2,00');
  });

  // ============================================================================
  // Paso 8f: Configuración WhatsApp Business y envío con trazabilidad
  // ============================================================================
  it('debería configurar WhatsApp Business, enviar mensaje y procesar webhook de entrega', async () => {
    const { WhatsAppConfigRepository } = await import('../whatsapp/whatsapp.repository');
    const { WhatsAppService } = await import('../whatsapp/whatsapp.service');
    const { NotificationRepository } = await import('../notifications/notifications.repository');
    const { PatientRepository } = await import('../patients/patients.repository');

    const notificationRepo = new NotificationRepository(pool);
    const service = new WhatsAppService(
      new WhatsAppConfigRepository(pool),
      notificationRepo,
      new PatientRepository(pool),
      {
        ENCRYPTION_KEY: 'clave-de-integracion-para-cifrado',
        WHATSAPP_API_URL: 'https://graph.facebook.com/v18.0',
        WHATSAPP_APP_SECRET: 'app-secret-de-prueba',
      }
    );

    const status = await service.getStatus();
    expect(status.mode).toBe('mock');
    expect(status.effective_mode).toBe('mock');
    expect(status.source).toBe('database');

    const updated = await service.updateConfig(
      {
        mode: 'mock',
        verifyToken: 'verify-token-de-prueba',
        defaultLanguage: 'es_VE',
        isEnabled: true,
      },
      userId
    );
    expect(updated.error).toBeUndefined();
    expect(updated.status?.verify_token_configured).toBe(true);

    expect(
      await service.verifyWebhook('subscribe', 'verify-token-de-prueba', 'challenge-xyz')
    ).toBe('challenge-xyz');
    expect(await service.verifyWebhook('subscribe', 'otro', 'challenge-xyz')).toBeNull();

    const sent = await service.sendTemplate({
      to: '04121234567',
      templateName: 'appointment_confirmation',
      parameters: ['Juan', 'Consultorio'],
      patientId,
    });
    expect(sent.success).toBe(true);
    expect(sent.messageId).toMatch(/^wamid\.MOCK_/);

    const log = await notificationRepo.getLog(sent.logId!);
    expect(log?.channel).toBe('whatsapp');
    expect(log?.recipient).toBe('584121234567');
    expect(log?.status).toBe('sent');
    expect(log?.provider_message_id).toBe(sent.messageId);

    const webhook = await service.handleWebhookStatuses([
      { messageId: sent.messageId!, status: 'delivered', timestamp: '1766840400' },
    ]);
    expect(webhook.updated).toBe(1);
    expect((await notificationRepo.getLog(sent.logId!))?.status).toBe('delivered');
  });

  // ============================================================================
  // Paso 8g: Plantillas de recordatorio según especialidad (Task 5.2)
  // ============================================================================
  it('debería sembrar, personalizar y renderizar plantillas de recordatorio por especialidad', async () => {
    const { SpecialtyRepository } = await import('../specialties/specialties.repository');
    const { ReminderTemplateRepository } = await import('../reminder-templates/reminder-templates.repository');
    const { ReminderTemplateService } = await import('../reminder-templates/reminder-templates.service');

    const specialtyRepo = new SpecialtyRepository(pool);
    const reminderRepo = new ReminderTemplateRepository(pool);
    const service = new ReminderTemplateService(reminderRepo, specialtyRepo);

    const specialties = (await specialtyRepo.list({ includeInactive: true })).specialties;
    expect(specialties.length).toBeGreaterThan(0);
    const cardiology = specialties.find((s) => s.code === 'CAR');
    expect(cardiology).toBeDefined();

    const seeded = await reminderRepo.list({ specialty_id: cardiology!.id });
    expect(seeded.map((t) => t.reminder_stage).sort()).toEqual([
      'confirmation',
      'reminder_24h',
      'reminder_48h',
      'reminder_day',
    ]);
    expect(seeded.find((t) => t.reminder_stage === 'confirmation')?.body_template).toContain(
      'electrocardiogramas'
    );

    const saved = await service.save({
      specialty_id: cardiology!.id,
      reminder_stage: 'reminder_48h',
      channel: 'whatsapp',
      body_template: 'Hola {{nombre}}, su cita de cardiología con {{doctor}} es el {{fecha}} a las {{hora}}. Traiga sus electrocardiogramas.',
    });
    expect(saved.error).toBeUndefined();

    const resolved = await service.resolveAndRender({
      specialty_id: cardiology!.id,
      stage: 'reminder_48h',
      channel: 'whatsapp',
      variables: { nombre: 'Ana', doctor: 'Dr. Pérez', fecha: '2026-12-31', hora: '09:00' },
    });
    expect(resolved.error).toBeUndefined();
    expect(resolved.rendered?.body).toContain('Hola Ana');
    expect(resolved.rendered?.body).toContain('electrocardiogramas');
    expect(resolved.rendered?.missing_variables).toEqual([]);
    expect(resolved.rendered?.whatsapp_template_name).toBe('appointment_reminder_48h');

    const invalid = await service.save({
      specialty_id: cardiology!.id,
      reminder_stage: 'reminder_48h',
      channel: 'whatsapp',
      body_template: 'Hola {{diagnostico}}',
    });
    expect(invalid.error).toMatch(/Variables no permitidas/);

    const restored = await service.restoreDefaults(cardiology!.id);
    expect(restored.error).toBeUndefined();
    expect(restored.templates.length).toBe(4);
    expect(restored.templates.map((t) => t.reminder_stage).sort()).toEqual([
      'confirmation',
      'reminder_24h',
      'reminder_48h',
      'reminder_day',
    ]);
  });

  // ============================================================================
  // Paso 9: Crear notificación de factura lista
  // ============================================================================
  it('debería crear una notificación de factura lista para el paciente', async () => {
    const result = await pool.query(
      `INSERT INTO notification_logs (
        patient_id, invoice_id, channel, recipient, template_id,
        subject, body, status
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
      RETURNING id, status`,
      [
        patientId,
        invoiceId,
        'email',
        TEST_PATIENT.email,
        null,
        'Su factura está lista',
        `Hola ${TEST_PATIENT.first_name}, su factura N° ${invoiceNumber} está disponible para descarga.`,
        'sent',
      ]
    );

    expect(result.rows.length).toBe(1);
    expect(result.rows[0].status).toBe('sent');
  });

  // ============================================================================
  // Paso 9 (corregido): Verificar flujo completo
  // ============================================================================
  it('debería verificar la integridad del flujo completo', async () => {
    // Verificar que todos los registros existen y están vinculados
    const consultationResult = await pool.query(
      `SELECT c.id, c.patient_id, c.doctor_id, c.appointment_id,
              i.id AS invoice_id
       FROM consultations c
       LEFT JOIN invoices i ON i.consultation_id = c.id
       WHERE c.id = $1`,
      [consultationId]
    );

    expect(consultationResult.rows.length).toBe(1);
    expect(consultationResult.rows[0].patient_id).toBe(patientId);
    expect(consultationResult.rows[0].doctor_id).toBe(userId);
    expect(consultationResult.rows[0].appointment_id).toBe(appointmentId);
    expect(consultationResult.rows[0].invoice_id).toBe(invoiceId);

    // Verificar factura
    const invoiceResult = await pool.query(
      `SELECT i.id, i.status, i.total, i.currency
       FROM invoices i
       WHERE i.id = $1`,
      [invoiceId]
    );

    expect(invoiceResult.rows.length).toBe(1);
    expect(invoiceResult.rows[0].status).toBe('paid');
    expect(Number(invoiceResult.rows[0].total)).toBe(17.40);
    expect(invoiceResult.rows[0].currency).toBe('VES');

    const paymentsResult = await pool.query(
      'SELECT COUNT(*)::int AS total FROM payments WHERE invoice_id = $1',
      [invoiceId]
    );
    expect(paymentsResult.rows[0].total).toBe(2);

    // Verificar notificación
    const notificationResult = await pool.query(
      `SELECT nl.id, nl.status, nl.channel, nl.recipient
       FROM notification_logs nl
       WHERE nl.invoice_id = $1`,
      [invoiceId]
    );

    expect(notificationResult.rows.length).toBe(1);
    expect(notificationResult.rows[0].status).toBe('sent');
    expect(notificationResult.rows[0].channel).toBe('email');
    expect(notificationResult.rows[0].recipient).toBe(TEST_PATIENT.email);
  });
});

describeDb('Integración: Validaciones de negocio', () => {
  let clinicId2: string;
  let userId2: string;

  beforeAll(async () => {
    // Crear consultorio y usuario para pruebas de validación
    const clinicResult = await pool.query(
      `INSERT INTO clinic_config (name, rif, address, consultation_fee, currency, tax_rate, is_active)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       RETURNING id`,
      ['Consultorio Validación', 'J-00000000-2', 'Av. Test, Caracas', 20.00, 'VES', 16.00, true]
    );
    clinicId2 = clinicResult.rows[0].id;

    const passwordHash = await hashPassword('Test1234!');
    const userResult = await pool.query(
      `INSERT INTO users (email, password_hash, full_name, cedula, role_id, clinic_config_id, time_zone, is_active)
       VALUES ($1, $2, $3, $4, (SELECT id FROM roles WHERE name = 'administrador' LIMIT 1), $5, $6, $7)
       RETURNING id`,
      ['validador@medical-system.ve', passwordHash, 'Validador Sistema', 'V-87654321', clinicId2, 'America/Caracas', true]
    );
    userId2 = userResult.rows[0].id;
  });

  it('debería rechazar cédula duplicada en pacientes', async () => {
    // Crear primer paciente
    await pool.query(
      `INSERT INTO patients (cedula_type, cedula_number, first_name, last_name, birth_date, consent_data_processing, created_by)
       VALUES ($1, $2, $3, $4, $5, $6, $7)`,
      ['V', '11111111', 'Ana', 'Gómez', '1990-01-01', true, userId2]
    );

    // Intentar crear segundo paciente con misma cédula
    let duplicateError: Error | undefined;
    try {
      await pool.query(
        `INSERT INTO patients (cedula_type, cedula_number, first_name, last_name, birth_date, consent_data_processing, created_by)
         VALUES ($1, $2, $3, $4, $5, $6, $7)
         RETURNING id`,
        ['V', '11111111', 'Ana', 'Gómez', '1990-01-01', true, userId2]
      );
    } catch (err) {
      duplicateError = err as Error;
    }

    // La inserción debería fallar por restricción única
    expect(duplicateError).toBeDefined();
    expect(duplicateError?.message).toContain('unique');
    expect(duplicateError?.message).toContain('duplicate key');
  });

  it('debería validar formato de CIE-10 en diagnósticos', () => {
    const icd10Regex = /^[A-Z][0-9]{2}(\.[0-9]{1,2})?$/;
    expect(icd10Regex.test('I10')).toBe(true);
    expect(icd10Regex.test('E11.9')).toBe(true);
    expect(icd10Regex.test('INVALID')).toBe(false);
    expect(icd10Regex.test('12345')).toBe(false);
  });

  it('debería validar cálculo de IVA y total en facturas', () => {
    const subtotal = 100.00;
    const taxRate = 16.00;
    const taxAmount = parseFloat((subtotal * (taxRate / 100)).toFixed(2));
    const total = parseFloat((subtotal + taxAmount).toFixed(2));

    expect(taxAmount).toBe(16.00);
    expect(total).toBe(116.00);
  });

  it('debería validar conversión de monedas', () => {
    // Simular conversión VES a USD con tipo de cambio
    const amountVES = 100.00;
    const exchangeRate = 35.5; // 1 USD = 35.5 VES
    const amountUSD = parseFloat((amountVES / exchangeRate).toFixed(2));

    expect(amountUSD).toBe(2.82);
  });
});