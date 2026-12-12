/**
 * Rutas de pacientes
 * Medical-System — Consultorio Médico Especializado (Venezuela)
 * 
 * Principio SRP: Solo define rutas y vincula middlewares/controladores.
 */

import { Router } from 'express';
import {
  listPatientsController,
  getPatientByIdController,
  getPatientByCedulaController,
  createPatientController,
  updatePatientController,
  deactivatePatientController,
} from './patients.controller';
import {
  authenticateMiddleware,
  authorizeMiddleware,
  authorizeAnyMiddleware,
  AuthenticatedRequest,
} from '../auth/auth.controller';

const router = Router();

/**
 * @route   GET /api/v1/patients
 * @desc    Listar pacientes con filtros y paginación
 * @access  Privado (requiere autenticación)
 */
router.get(
  '/',
  authenticateMiddleware,
  authorizeAnyMiddleware(['patients:read', 'users:read']),
  listPatientsController
);

/**
 * @route   GET /api/v1/patients/:id
 * @desc    Obtener paciente por ID
 * @access  Privado (requiere autenticación)
 */
router.get(
  '/:id',
  authenticateMiddleware,
  authorizeAnyMiddleware(['patients:read', 'users:read']),
  getPatientByIdController
);

/**
 * @route   GET /api/v1/patients/cedula/:cedulaType/:cedulaNumber
 * @desc    Obtener paciente por cédula venezolana
 * @access  Privado (requiere autenticación)
 */
router.get(
  '/cedula/:cedulaType/:cedulaNumber',
  authenticateMiddleware,
  authorizeAnyMiddleware(['patients:read', 'users:read']),
  getPatientByCedulaController
);

/**
 * @route   POST /api/v1/patients
 * @desc    Crear un nuevo paciente
 * @access  Privado (requiere patients:write o users:write)
 */
router.post(
  '/',
  authenticateMiddleware,
  authorizeAnyMiddleware(['patients:write', 'users:write']),
  createPatientController
);

/**
 * @route   PUT /api/v1/patients/:id
 * @desc    Actualizar un paciente existente
 * @access  Privado (requiere patients:write o users:write)
 */
router.put(
  '/:id',
  authenticateMiddleware,
  authorizeAnyMiddleware(['patients:write', 'users:write']),
  updatePatientController
);

/**
 * @route   DELETE /api/v1/patients/:id
 * @desc    Desactivar paciente (soft delete)
 * @access  Privado (solo administrador o médico titular)
 */
router.delete(
  '/:id',
  authenticateMiddleware,
  authorizeMiddleware('patients:write'),
  deactivatePatientController
);

export default router;