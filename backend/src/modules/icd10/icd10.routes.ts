/**
 * Rutas del módulo ICD-10
 * Medical-System — Consultorio Médico Especializado (Venezuela)
 */

import { Router } from 'express';
import {
  listIcd10Controller,
  getIcd10ByCodeController,
  getFrequentIcd10Controller,
} from './icd10.controller';
import { authenticateMiddleware, authorizeAnyMiddleware } from '../auth/auth.controller';

const router = Router();
const READ_PERMISSIONS = ['consultations:read', 'users:read'];

router.get('/', authenticateMiddleware, authorizeAnyMiddleware(READ_PERMISSIONS), listIcd10Controller);
router.get('/frequent', authenticateMiddleware, authorizeAnyMiddleware(READ_PERMISSIONS), getFrequentIcd10Controller);
router.get('/:code', authenticateMiddleware, authorizeAnyMiddleware(READ_PERMISSIONS), getIcd10ByCodeController);

export default router;
