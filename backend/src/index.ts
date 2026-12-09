/**
 * Punto de entrada de la aplicación Medical-Vital Backend
 * Inicializa el servidor Express y los módulos
 */

import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { config } from './config';

// Crear aplicación Express
const app = express();

// Middleware de seguridad
app.use(helmet());
app.use(cors({
  origin: config.appUrl,
  credentials: true,
}));

// Middleware para parsear JSON
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));

// Ruta de salud
app.get('/health', (_req, res) => {
  res.json({
    status: 'ok',
    service: 'medical-vital-backend',
    version: '1.0.0',
    timestamp: new Date().toISOString(),
    environment: config.nodeEnv,
  });
});

// Ruta base de la API
app.get('/api/v1', (_req, res) => {
  res.json({
    name: 'Medical-Vital API',
    version: '1.0.0',
    description: 'Consultorio Médico Especializado - Venezuela',
    endpoints: {
      health: '/health',
      auth: '/api/v1/auth',
      patients: '/api/v1/patients',
      appointments: '/api/v1/appointments',
      consultations: '/api/v1/consultations',
      prescriptions: '/api/v1/prescriptions',
      invoices: '/api/v1/invoices',
      clinic: '/api/v1/clinic',
    },
  });
});

// Middleware de manejo de errores (básico)
app.use((err: any, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  console.error(err);
  const status = err.statusCode || 500;
  res.status(status).json({
    error: err.message || 'Error interno del servidor',
    ...(config.nodeEnv === 'development' && { stack: err.stack }),
  });
});

// Manejo de rutas no encontradas
app.use((_req, res) => {
  res.status(404).json({ error: 'Ruta no encontrada' });
});

// Iniciar servidor
const server = app.listen(config.port, () => {
  console.log(`🚀 Medical-Vital Backend iniciado`);
  console.log(`   Entorno: ${config.nodeEnv}`);
  console.log(`   Puerto: ${config.port}`);
  console.log(`   URL: ${config.appUrl}`);
  console.log(`   Base de datos: ${config.postgresHost}:${config.postgresPort}/${config.postgresDb}`);
  console.log(`   Zona horaria: ${config.timezone}`);
});

export default server;