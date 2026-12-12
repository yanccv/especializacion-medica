/**
 * Setup de entorno para Jest
 * Medical-System — Consultorio Médico Especializado (Venezuela)
 *
 * Las pruebas unitarias NO requieren PostgreSQL: usan repositorios en memoria.
 * La preparación de la base de datos vive en
 * src/modules/integration/integration.test.ts y solo se ejecuta cuando
 * RUN_DB_TESTS=true.
 */

process.env.NODE_ENV = process.env.NODE_ENV || 'test';
