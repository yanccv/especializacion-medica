/**
 * Pruebas de integración end-to-end
 * Medical-Vital — Consultorio Médico Especializado (Venezuela)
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
  email: 'admin@medical-vital.ve',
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

// Helper para obtener el pool de pruebas
let pool: Pool;

beforeAll(async () => {
  pool = new Pool({
    host: process.env.POSTGRES_HOST || 'localhost',
    port: parseInt(process.env.POSTGRES_PORT || '5432', 10),
    database: process.env.POSTGRES_DB || 'medical_vital_test',
    user: process.env.POSTGRES_USER || 'postgres',
    password: process.env.POSTGRES_PASSWORD || 'postgres',
  });
});

afterAll(async () => {
  if (pool) {
    await pool.end();
  }
});

describe('Integración End-to-End: Flujo completo del consultorio', () => {
  let clinicId: string;
  let roleId: string;
  let userId: string;
  let accessToken: string;
  let patientId: string;
  let appointmentId: string;
  let consultationId: string;
  let invoiceId: string;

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
        'consultorio@medical-vital.ve',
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
        cedula_type, cedula_number, cedula, first_name, last_name, full_name,
        birth_date, gender, blood_type, phone, whatsapp, email, address,
        state, city, parish, ivss_number, emergency_contact_name,
        emergency_contact_phone, allergies, chronic_conditions,
        current_medications, consent_data_processing, consent_marketing,
        consent_whatsapp, created_by
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13,
              $14, $15, $16, $17, $18, $19, $20, $21, $22, $23, $24, $25)
      RETURNING id, cedula`,
      [
        TEST_PATIENT.cedula_type,
        TEST_PATIENT.cedula_number,
        `${TEST_PATIENT.cedula_type}-${TEST_PATIENT.cedula_number}`,
        TEST_PATIENT.first_name,
        TEST_PATIENT.last_name,
        `${TEST_PATIENT.first_name} ${TEST_PATIENT.last_name}`,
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
        appointment_id, consultation_id, patient_id, user_id,
        rif_issuer, rif_customer, customer_name, customer_address,
        issue_date, subtotal, tax_rate, tax_amount, retention_amount,
        total, currency, payment_method, status
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17)
      RETURNING id, invoice_number, total`,
      [
        appointmentId,
        consultationId,
        patientId,
        userId,
        TEST_CLINIC.rif,
        TEST_PATIENT.cedula,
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
    expect(invoiceId).toBeDefined();
    expect(result.rows[0].total).toBe(17.40);
    expect(result.rows[0].invoice_number).toMatch(/^[A-Z]-\d+$/);
  });

  // ============================================================================
  // Paso 8: Autorizar factura ante SENIAT (simulado)
  // ============================================================================
  it('debería autorizar la factura ante el SENIAT', async () => {
    const result = await pool.query(
      `UPDATE invoices
       SET status = 'authorized',
           seniat_authorization_number = $1,
           seniat_control_code = $2,
           seniat_authorized_at = $3,
           updated_at = NOW()
       WHERE id = $4
       RETURNING id, status, seniat_authorization_number, seniat_control_code`,
      [
        'AUT-20261215-001',
        'CTRL-20261215-001',
        new Date('2026-12-15T11:05:00-04:00').toISOString(),
        invoiceId,
      ]
    );

    expect(result.rows.length).toBe(1);
    expect(result.rows[0].status).toBe('authorized');
    expect(result.rows[0].seniat_authorization_number).toBe('AUT-20261215-001');
    expect(result.rows[0].seniat_control_code).toBe('CTRL-20261215-001');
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
        `Hola ${TEST_PATIENT.first_name}, su factura N° ${result.rows[0].invoice_number} está disponible para descarga.`,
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
              a.invoice_id
       FROM consultations c
       LEFT JOIN invoices a ON a.consultation_id = c.id
       WHERE c.id = $1`,
      [consultationId]
    );

    expect(consultationResult.rows.length).toBe(1);
    expect(consultationResult.rows[0].patient_id).toBe(patientId);
    expect(consultationResult.rows[0].doctor_id).toBe(userId);
    expect(consultationResult.rows[0].appointment_id).toBe(appointmentId);

    // Verificar factura
    const invoiceResult = await pool.query(
      `SELECT i.id, i.status, i.total, i.currency
       FROM invoices i
       WHERE i.id = $1`,
      [invoiceId]
    );

    expect(invoiceResult.rows.length).toBe(1);
    expect(invoiceResult.rows[0].status).toBe('authorized');
    expect(invoiceResult.rows[0].total).toBe(17.40);
    expect(invoiceResult.rows[0].currency).toBe('VES');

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

describe('Integración: Validaciones de negocio', () => {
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
      ['validador@medical-vital.ve', passwordHash, 'Validador Sistema', 'V-87654321', clinicId2, 'America/Caracas', true]
    );
    userId2 = userResult.rows[0].id;
  });

  it('debería rechazar cédula duplicada en pacientes', async () => {
    // Crear primer paciente
    await pool.query(
      `INSERT INTO patients (cedula_type, cedula_number, cedula, first_name, last_name, full_name, birth_date, consent_data_processing, created_by)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
      ['V', '11111111', 'V-11111111', 'Ana', 'Gómez', 'Ana Gómez', '1990-01-01', true, userId2]
    );

    // Intentar crear segundo paciente con misma cédula
    const result = await pool.query(
      `INSERT INTO patients (cedula_type, cedula_number, cedula, first_name, last_name, full_name, birth_date, consent_data_processing, created_by)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
       RETURNING id`,
      ['V', '11111111', 'V-11111111', 'Ana', 'Gómez', 'Ana Gómez', '1990-01-01', true, userId2]
    ).catch((err) => ({ error: err.message, rows: [] }));

    // La inserción debería fallar por restricción única
    expect(result.error).toBeDefined();
    expect(result.error.message).toContain('unique');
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