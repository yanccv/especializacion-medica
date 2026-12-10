/**
 * Setup global para pruebas de Jest
 * Medical-Vital — Consultorio Médico Especializado (Venezuela)
 * 
 * Prepara la base de datos de prueba antes de ejecutar las pruebas
 * y limpia los datos después de cada prueba.
 */

const { Pool } = require('pg');
const fs = require('fs');
const path = require('path');

let pool;

beforeAll(async () => {
  // Conectar a la base de datos de prueba
  pool = new Pool({
    host: process.env.POSTGRES_HOST || 'localhost',
    port: parseInt(process.env.POSTGRES_PORT || '5432', 10),
    database: process.env.POSTGRES_DB || 'medical_vital_test',
    user: process.env.POSTGRES_USER || 'postgres',
    password: process.env.POSTGRES_PASSWORD || 'postgres',
  });

  // Ejecutar migraciones SQL
  const migrationPath = path.resolve(__dirname, '../migrations/001_initial_schema.sql');
  const migrationSQL = fs.readFileSync(migrationPath, 'utf-8');
  
  try {
    await pool.query(migrationSQL);
    console.log('✅ Migraciones ejecutadas en base de datos de prueba');
  } catch (error) {
    // Ignorar errores de "already exists" (el CI ya puede haber ejecutado las migraciones)
    if (error.message.includes('already exists')) {
      console.log('⚠️  Algunas tablas ya existen (migraciones previas), continuando...');
    } else {
      console.error('❌ Error ejecutando migraciones:', error.message);
      throw error;
    }
  }
});

afterAll(async () => {
  if (pool) {
    await pool.end();
  }
});

beforeEach(async () => {
  // Limpiar datos de prueba antes de cada prueba (en orden de dependencias inversa)
  const cleanupQueries = [
    'DELETE FROM notification_logs;',
    'DELETE FROM payment_logs;',
    'DELETE FROM invoice_tax_lines;',
    'DELETE FROM invoice_items;',
    'DELETE FROM invoices;',
    'DELETE FROM consultation_diagnoses;',
    'DELETE FROM consultations;',
    'DELETE FROM appointments;',
    'DELETE FROM patients;',
    'DELETE FROM users;',
    'DELETE FROM clinic_config;',
  ];

  for (const query of cleanupQueries) {
    try {
      await pool.query(query);
    } catch (error) {
      // Ignorar errores de tabla no existente
    }
  }
});

afterEach(async () => {
  // Limpiar después de cada prueba
  const cleanupQueries = [
    'DELETE FROM notification_logs;',
    'DELETE FROM invoice_tax_lines;',
    'DELETE FROM invoice_items;',
    'DELETE FROM invoices;',
    'DELETE FROM consultation_diagnoses;',
    'DELETE FROM consultations;',
    'DELETE FROM appointments;',
    'DELETE FROM patients;',
    'DELETE FROM users;',
    'DELETE FROM clinic_config;',
  ];

  for (const query of cleanupQueries) {
    try {
      await pool.query(query);
    } catch (error) {
      // Ignorar errores
    }
  }
});

module.exports = {
  getPool: () => pool,
};