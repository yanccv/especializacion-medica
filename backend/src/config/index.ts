/**
 * Configuración de la aplicación Medical-System
 * Lee variables de entorno y expone valores tipados
 */

import dotenv from 'dotenv';

// Cargar variables de entorno
dotenv.config();

const getEnv = (key: string, fallback?: string): string => {
  const value = process.env[key];
  if (value === undefined && fallback === undefined) {
    throw new Error(`Variable de entorno requerida no definida: ${key}`);
  }
  return value ?? fallback!;
};

const getEnvNumber = (key: string, fallback?: number): number => {
  const value = getEnv(key, fallback?.toString());
  const num = Number(value);
  if (isNaN(num)) {
    throw new Error(`Variable de entorno ${key} debe ser un número`);
  }
  return num;
};

export const config = {
  // Entorno
  nodeEnv: getEnv('NODE_ENV', 'development'),
  port: getEnvNumber('APP_PORT', 3000),
  appUrl: getEnv('APP_URL', 'http://localhost:3000'),

  // Base de datos
  databaseUrl: getEnv('DATABASE_URL'),
  postgresHost: getEnv('POSTGRES_HOST', 'localhost'),
  postgresPort: getEnvNumber('POSTGRES_PORT', 5432),
  postgresDb: getEnv('POSTGRES_DB', 'medical_vital'),
  postgresUser: getEnv('POSTGRES_USER', 'medical_admin'),
  postgresPassword: getEnv('POSTGRES_PASSWORD'),

  // Zona horaria
  timezone: getEnv('TZ', 'America/Caracas'),

  // JWT
  jwtAccessSecret: getEnv('JWT_ACCESS_SECRET'),
  jwtRefreshSecret: getEnv('JWT_REFRESH_SECRET'),
  jwtAccessExpiresIn: getEnv('JWT_ACCESS_EXPIRES_IN', '15m'),
  jwtRefreshExpiresIn: getEnv('JWT_REFRESH_EXPIRES_IN', '7d'),
  bcryptSaltRounds: getEnvNumber('BCRYPT_SALT_ROUNDS', 12),

  // Cifrado
  encryptionKey: getEnv('ENCRYPTION_KEY'),

  // Correo
  smtpHost: getEnv('SMTP_HOST', 'localhost'),
  smtpPort: getEnvNumber('SMTP_PORT', 587),
  smtpUser: getEnv('SMTP_USER', ''),
  smtpPass: getEnv('SMTP_PASS', ''),
  emailFrom: getEnv('EMAIL_FROM', 'noreply@medical-system.ve'),

  // WhatsApp Business
  whatsappApiUrl: getEnv('WHATSAPP_API_URL', 'https://graph.facebook.com/v18.0'),
  whatsappPhoneNumberId: getEnv('WHATSAPP_PHONE_NUMBER_ID', ''),
  whatsappAccessToken: getEnv('WHATSAPP_ACCESS_TOKEN', ''),
  whatsappVerifyToken: getEnv('WHATSAPP_VERIFY_TOKEN', ''),
  whatsappAppSecret: getEnv('WHATSAPP_APP_SECRET', ''),

  // SENIAT
  seniatClientMode: getEnv('SENIAT_CLIENT_MODE', getEnv('NODE_ENV', 'development') === 'production' ? 'http' : 'mock'),
  seniatApiUrl: getEnv('SENIAT_API_URL', ''),
  seniatVerifyUrl: getEnv('SENIAT_VERIFY_URL', ''),
  seniatCertPath: getEnv('SENIAT_CERT_PATH', ''),
  seniatKeyPath: getEnv('SENIAT_KEY_PATH', ''),
  seniatEstablishmentCode: getEnv('SENIAT_ESTABLISHMENT_CODE', '001'),
  seniatPointOfSale: getEnv('SENIAT_POINT_OF_SALE', '001'),

  // BCV
  bcvApiUrl: getEnv('BCV_API_URL', ''),

  // Logging
  logLevel: getEnv('LOG_LEVEL', 'info'),

  // Rate limiting
  rateLimitWindowMs: getEnvNumber('RATE_LIMIT_WINDOW_MS', 900000),
  rateLimitMax: getEnvNumber('RATE_LIMIT_MAX', 100),
} as const;

export type Config = typeof config;