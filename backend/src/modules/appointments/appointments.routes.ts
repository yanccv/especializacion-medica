/**
 * Rutas de citas
 * Medical-System — Consultorio Médico Especializado (Venezuela)
 * 
 * Principio SRP: Solo define rutas y vincula middlewares/controladores.
 */

import { Router } from 'express';
import {
  listAppointmentsController,
  createAppointmentController,
  updateAppointmentController,
  cancelAppointmentController,
  confirmAppointmentController,
  completeAppointmentController,
  getAppointmentByIdController,
} from './appointments.controller';
import { runAppointmentRemindersController } from './appointment-reminders.controller';
import {
  authenticateMiddleware,
  authorizeAnyMiddleware,
} from '../auth/auth.controller';

const router = Router();

/**
 * @route   POST /api/v1/appointments/reminders/run
 * @desc    Ejecuta el flujo automático de recordatorios (48h/24h/día de cita)
 * @access  Privado (appointments:write)
 */
router.post(
  '/reminders/run',
  authenticateMiddleware,
  authorizeAnyMiddleware(['appointments:write', 'notifications:write']),
  runAppointmentRemindersController
);

/**
 * @route   GET /api/v1/appointments
 * @desc    Listar citas con filtros y paginación
 * @access  Privado (requiere autenticación)
 */
router.get(
  '/',
  authenticateMiddleware,
  authorizeAnyMiddleware(['appointments:read', 'users:read']),
  listAppointmentsController
);

/**
 * @route   GET /api/v1/appointments/:id
 * @desc    Obtener cita por ID
 * @access  Privado (requiere autenticación)
 */
router.get(
  '/:id',
  authenticateMiddleware,
  authorizeAnyMiddleware(['appointments:read', 'users:read']),
  getAppointmentByIdController
);

/**
 * @route   POST /api/v1/appointments
 * @desc    Crear una nueva cita
 * @access  Privado (requiere appointments:write o users:write)
 */
router.post(
  '/',
  authenticateMiddleware,
  authorizeAnyMiddleware(['appointments:write', 'users:write']),
  createAppointmentController
);

/**
 * @route   PUT /api/v1/appointments/:id
 * @desc    Actualizar una cita existente
 * @access  Privado (requiere appointments:write o users:write)
 */
router.put(
  '/:id',
  authenticateMiddleware,
  authorizeAnyMiddleware(['appointments:write', 'users:write']),
  updateAppointmentController
);

/**
 * @route   POST /api/v1/appointments/:id/confirm
 * @desc    Confirmar una cita
 * @access  Privado (requiere appointments:write o users:write)
 */
router.post(
  '/:id/confirm',
  authenticateMiddleware,
  authorizeAnyMiddleware(['appointments:write', 'users:write']),
  confirmAppointmentController
);

/**
 * @route   POST /api/v1/appointments/:id/cancel
 * @desc    Cancelar una cita
 * @access  Privado (requiere appointments:write o users:write)
 */
router.post(
  '/:id/cancel',
  authenticateMiddleware,
  authorizeAnyMiddleware(['appointments:write', 'users:write']),
  cancelAppointmentController
);

/**
 * @route   POST /api/v1/appointments/:id/complete
 * @desc    Marcar cita como completada
 * @access  Privado (requiere appointments:write o users:write)
 */
router.post(
  '/:id/complete',
  authenticateMiddleware,
  authorizeAnyMiddleware(['appointments:write', 'users:write']),
  completeAppointmentController
);

export default router;