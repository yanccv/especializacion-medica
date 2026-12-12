/**
 * Rutas de consultas clínicas
 * Medical-System — Consultorio Médico Especializado (Venezuela)
 * 
 * Principio SRP: Solo define rutas y vincula middlewares/controladores.
 */

import { Router } from 'express';
import {
  listConsultationsController,
  getConsultationByIdController,
  getConsultationByAppointmentController,
  createConsultationController,
  updateConsultationController,
  signConsultationController,
  addDiagnosisController,
  getDiagnosesController,
} from './consultations.controller';
import {
  authenticateMiddleware,
  authorizeMiddleware,
  authorizeAnyMiddleware,
  AuthenticatedRequest,
} from '../auth/auth.controller';

const router = Router();

/**
 * @route   GET /api/v1/consultations
 * @desc    Listar consultas con filtros y paginación
 * @access  Privado (requiere autenticación)
 */
router.get(
  '/',
  authenticateMiddleware,
  authorizeAnyMiddleware(['consultations:read', 'users:read']),
  listConsultationsController
);

/**
 * @route   GET /api/v1/consultations/:id
 * @desc    Obtener consulta por ID
 * @access  Privado (requiere autenticación)
 */
router.get(
  '/:id',
  authenticateMiddleware,
  authorizeAnyMiddleware(['consultations:read', 'users:read']),
  getConsultationByIdController
);

/**
 * @route   GET /api/v1/consultations/appointment/:appointmentId
 * @desc    Obtener consulta por ID de cita
 * @access  Privado (requiere autenticación)
 */
router.get(
  '/appointment/:appointmentId',
  authenticateMiddleware,
  authorizeAnyMiddleware(['consultations:read', 'users:read']),
  getConsultationByAppointmentController
);

/**
 * @route   POST /api/v1/consultations
 * @desc    Crear una nueva consulta clínica
 * @access  Privado (requiere consultations:write o users:write)
 */
router.post(
  '/',
  authenticateMiddleware,
  authorizeAnyMiddleware(['consultations:write', 'users:write']),
  createConsultationController
);

/**
 * @route   PUT /api/v1/consultations/:id
 * @desc    Actualizar una consulta existente (solo si no está firmada)
 * @access  Privado (requiere consultations:write o users:write)
 */
router.put(
  '/:id',
  authenticateMiddleware,
  authorizeAnyMiddleware(['consultations:write', 'users:write']),
  updateConsultationController
);

/**
 * @route   POST /api/v1/consultations/:id/sign
 * @desc    Firmar consulta digitalmente
 * @access  Privado (solo médico titular)
 */
router.post(
  '/:id/sign',
  authenticateMiddleware,
  authorizeMiddleware('consultations:sign'),
  signConsultationController
);

/**
 * @route   POST /api/v1/consultations/:id/diagnoses
 * @desc    Agregar diagnóstico CIE-10 a una consulta
 * @access  Privado (requiere consultations:write o users:write)
 */
router.post(
  '/:id/diagnoses',
  authenticateMiddleware,
  authorizeAnyMiddleware(['consultations:write', 'users:write']),
  addDiagnosisController
);

/**
 * @route   GET /api/v1/consultations/:id/diagnoses
 * @desc    Obtener diagnósticos de una consulta
 * @access  Privado (requiere autenticación)
 */
router.get(
  '/:id/diagnoses',
  authenticateMiddleware,
  authorizeAnyMiddleware(['consultations:read', 'users:read']),
  getDiagnosesController
);

export default router;