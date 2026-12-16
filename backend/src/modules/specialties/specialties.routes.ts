/**
 * Rutas del catálogo de especialidades
 * Medical-System — Consultorio Médico Especializado (Venezuela)
 *
 * Principio SRP: solo define rutas y vincula middlewares/controladores.
 * El mismo conjunto de handlers se expone en dos prefijos (spec §6.2):
 *   - /api/v1/specialties[/*]       (catálogo standalone)
 *   - /api/v1/clinic/specialties[/*] (alias dentro del consultorio)
 */

import { Router } from 'express';
import {
  listSpecialtiesController,
  getSpecialtyByIdController,
  getSpecialtyByCodeController,
  getSpecialtyFrequentIcd10Controller,
  createSpecialtyController,
  updateSpecialtyController,
} from './specialties.controller';
import {
  authenticateMiddleware,
  authorizeAnyMiddleware,
  authorizeMiddleware,
} from '../auth/auth.controller';

const READ_PERMISSIONS = ['clinic_config:read', 'users:read'];
const WRITE_PERMISSIONS = ['clinic_config:write'];

function createSpecialtyRouter(base: '' | '/specialties'): Router {
  const router = Router();
  const root = base || '/';
  const codePath = `${base}/code/:code`;
  const idPath = `${base}/:id`;
  const frequentPath = `${base}/:id/icd10-frequent`;

  /**
   * @route   GET /api/v1/specialties
   * @desc    Listar especialidades activas del catálogo base
   * @access  Privado (clinic_config:read o users:read)
   */
  router.get(
    root,
    authenticateMiddleware,
    authorizeAnyMiddleware(READ_PERMISSIONS),
    listSpecialtiesController
  );

  /**
   * @route   GET /api/v1/specialties/code/:code
   * @desc    Obtener especialidad por código (MG, CAR, PED...)
   * @access  Privado (clinic_config:read o users:read)
   */
  router.get(
    codePath,
    authenticateMiddleware,
    authorizeAnyMiddleware(READ_PERMISSIONS),
    getSpecialtyByCodeController
  );

  /**
   * @route   GET /api/v1/specialties/:id/icd10-frequent
   * @desc    CIE-10 frecuentes configurados para la especialidad
   * @access  Privado (clinic_config:read o users:read)
   */
  router.get(
    frequentPath,
    authenticateMiddleware,
    authorizeAnyMiddleware(READ_PERMISSIONS),
    getSpecialtyFrequentIcd10Controller
  );

  /**
   * @route   GET /api/v1/specialties/:id
   * @desc    Obtener especialidad por ID
   * @access  Privado (clinic_config:read o users:read)
   */
  router.post(
    root,
    authenticateMiddleware,
    authorizeAnyMiddleware(WRITE_PERMISSIONS),
    createSpecialtyController
  );

  router.put(
    idPath,
    authenticateMiddleware,
    authorizeAnyMiddleware(WRITE_PERMISSIONS),
    updateSpecialtyController
  );

  router.get(
    idPath,
    authenticateMiddleware,
    authorizeAnyMiddleware(READ_PERMISSIONS),
    getSpecialtyByIdController
  );

  return router;
}

export const specialtyRoutes = createSpecialtyRouter('');
export const clinicSpecialtyRoutes = createSpecialtyRouter('/specialties');

export default specialtyRoutes;
