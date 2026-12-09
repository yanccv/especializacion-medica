/**
 * Script de migración — Medical-Vital Backend
 * Ejecuta los archivos SQL de migración contra la base de datos PostgreSQL
 *
 * Uso:
 *   npx ts-node scripts/migrate.ts up          # Ejecutar migraciones pendientes
 *   npx ts-node scripts/migrate.ts status      # Mostrar estado de migraciones
 *   npx ts-node scripts/migrate.ts down        # Revertir última migración (no implementado en v1)
 */

import { Client } from 'pg';
import * as fs from 'fs';
import * as path from 'path';
import * as dotenv from 'dotenv';

// Cargar variables de entorno
dotenv.config({ path: path.resolve(__dirname, '../.env') });

const MIGRATIONS_DIR = path.resolve(__dirname, '../migrations');
const MIGRATIONS_TABLE = 'schema_migrations';

interface MigrationRecord {
  version: string;
  applied_at: Date;
}

/**
 * Obtener lista de archivos de migración ordenados por nombre
 */
function getMigrationFiles(): string[] {
  if (!fs.existsSync(MIGRATIONS_DIR)) {
    console.error(`❌ Directorio de migraciones no encontrado: ${MIGRATIONS_DIR}`);
    process.exit(1);
  }

  const files = fs
    .readdirSync(MIGRATIONS_DIR)
    .filter((f) => f.endsWith('.sql'))
    .sort();

  return files;
}

/**
 * Crear tabla de control de migraciones si no existe
 */
async function ensureMigrationsTable(client: Client): Promise<void> {
  await client.query(`
    CREATE TABLE IF NOT EXISTS ${MIGRATIONS_TABLE} (
      version VARCHAR(255) PRIMARY KEY,
      applied_at TIMESTAMPTZ DEFAULT NOW()
    )
  `);
}

/**
 * Obtener migraciones ya aplicadas
 */
async function getAppliedMigrations(client: Client): Promise<string[]> {
  await ensureMigrationsTable(client);
  const result = await client.query<MigrationRecord>(
    `SELECT version FROM ${MIGRATIONS_TABLE} ORDER BY version`
  );
  return result.rows.map((row) => row.version);
}

/**
 * Aplicar un archivo de migración individual
 */
async function applyMigration(client: Client, fileName: string): Promise<void> {
  const filePath = path.join(MIGRATIONS_DIR, fileName);
  const sql = fs.readFileSync(filePath, 'utf-8');

  console.log(`📦 Aplicando migración: ${fileName}...`);

  await client.query('BEGIN');
  try {
    await client.query(sql);
    await client.query(
      `INSERT INTO ${MIGRATIONS_TABLE} (version, applied_at) VALUES ($1, NOW())`,
      [fileName]
    );
    await client.query('COMMIT');
    console.log(`✅ Migración aplicada: ${fileName}`);
  } catch (error) {
    await client.query('ROLLBACK');
    console.error(`❌ Error aplicando migración ${fileName}:`, error);
    throw error;
  }
}

/**
 * Comando: up — Aplicar todas las migraciones pendientes
 */
async function cmdUp(): Promise<void> {
  const client = new Client({
    connectionString: process.env.DATABASE_URL,
    host: process.env.POSTGRES_HOST,
    port: Number(process.env.POSTGRES_PORT) || 5432,
    database: process.env.POSTGRES_DB,
    user: process.env.POSTGRES_USER,
    password: process.env.POSTGRES_PASSWORD,
    ssl: process.env.NODE_ENV === 'production' ? { rejectUnauthorized: false } : false,
  });

  try {
    await client.connect();
    console.log('🔗 Conectado a PostgreSQL');

    const applied = await getAppliedMigrations(client);
    const allFiles = getMigrationFiles();
    const pending = allFiles.filter((f) => !applied.includes(f));

    if (pending.length === 0) {
      console.log('✨ Todas las migraciones están al día.');
      return;
    }

    console.log(`📋 Encontradas ${pending.length} migración(es) pendiente(s):`);
    pending.forEach((f) => console.log(`   - ${f}`));

    for (const file of pending) {
      await applyMigration(client, file);
    }

    console.log('🎉 Todas las migraciones se aplicaron correctamente.');
  } catch (error) {
    console.error('💥 Error durante la ejecución de migraciones:', error);
    process.exit(1);
  } finally {
    await client.end();
  }
}

/**
 * Comando: status — Mostrar estado de migraciones
 */
async function cmdStatus(): Promise<void> {
  const client = new Client({
    connectionString: process.env.DATABASE_URL,
    host: process.env.POSTGRES_HOST,
    port: Number(process.env.POSTGRES_PORT) || 5432,
    database: process.env.POSTGRES_DB,
    user: process.env.POSTGRES_USER,
    password: process.env.POSTGRES_PASSWORD,
    ssl: process.env.NODE_ENV === 'production' ? { rejectUnauthorized: false } : false,
  });

  try {
    await client.connect();
    console.log('🔗 Conectado a PostgreSQL');

    const applied = await getAppliedMigrations(client);
    const allFiles = getMigrationFiles();
    const pending = allFiles.filter((f) => !applied.includes(f));

    console.log('\n📊 Estado de migraciones:');
    console.log(`   Aplicadas: ${applied.length}`);
    console.log(`   Pendientes: ${pending.length}`);

    if (applied.length > 0) {
      console.log('\n   ✅ Aplicadas:');
      applied.forEach((v) => console.log(`      - ${v}`));
    }

    if (pending.length > 0) {
      console.log('\n   ⏳ Pendientes:');
      pending.forEach((v) => console.log(`      - ${v}`));
    }

    console.log('');
  } catch (error) {
    console.error('💥 Error obteniendo estado:', error);
    process.exit(1);
  } finally {
    await client.end();
  }
}

/**
 * Comando: down — Revertir última migración (placeholder para v1)
 */
async function cmdDown(): Promise<void> {
  console.warn('⚠️  El comando down no está implementado en la versión 1.');
  console.warn('   Para revertir, restaure desde un backup de la base de datos.');
  process.exit(1);
}

/**
 * Punto de entrada
 */
async function main(): Promise<void> {
  const command = process.argv[2];

  switch (command) {
    case 'up':
      await cmdUp();
      break;
    case 'status':
      await cmdStatus();
      break;
    case 'down':
      await cmdDown();
      break;
    default:
      console.log('Uso: npx ts-node scripts/migrate.ts [up|status|down]');
      console.log('');
      console.log('Comandos:');
      console.log('  up     - Aplicar migraciones pendientes');
      console.log('  status - Mostrar estado de migraciones');
      console.log('  down   - No implementado en v1');
      process.exit(1);
  }
}

main().catch((error) => {
  console.error('💥 Error fatal:', error);
  process.exit(1);
});