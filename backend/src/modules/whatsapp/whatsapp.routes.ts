/**
 * Rutas de WhatsApp Business API (Task 5.1)
 * Medical-System — Consultorio Médico Especializado (Venezuela)
 *
 * Principio SRP: solo define rutas y vincula middlewares/controladores.
 */

import { Router } from 'express';
import {
  authenticateMiddleware,
  authorizeAnyMiddleware,
} from '../auth/auth.controller';
import {
  getWhatsAppConfigController,
  updateWhatsAppConfigController,
  sendWhatsAppTestController,
  sendWhatsAppTemplateController,
  verifyWhatsAppWebhookController,
  whatsAppWebhookController,
} from './whatsapp.controller';

const router = Router();

/** GET /api/v1/whatsapp/webhook — verificación del webhook por Meta (público) */
router.get('/webhook', verifyWhatsAppWebhookController);

/** POST /api/v1/whatsapp/webhook — callbacks de entrega de Meta (público, firmado) */
router.post('/webhook', whatsAppWebhookController);

/** GET /api/v1/whatsapp/config — estado de la integración (sin secretos) */
router.get(
  '/config',
  authenticateMiddleware,
  authorizeAnyMiddleware(['clinic_config:read', 'notifications:read']),
  getWhatsAppConfigController
);

/** PUT /api/v1/whatsapp/config — configurar proveedor y credenciales */
router.put(
  '/config',
  authenticateMiddleware,
  authorizeAnyMiddleware(['clinic_config:write', 'notifications:write']),
  updateWhatsAppConfigController
);

/** POST /api/v1/whatsapp/test — mensaje de prueba de conexión */
router.post(
  '/test',
  authenticateMiddleware,
  authorizeAnyMiddleware(['notifications:send_whatsapp']),
  sendWhatsAppTestController
);

/** POST /api/v1/whatsapp/templates/:templateName/send — envío de plantilla aprobada */
router.post(
  '/templates/:templateName/send',
  authenticateMiddleware,
  authorizeAnyMiddleware(['notifications:send_whatsapp']),
  sendWhatsAppTemplateController
);

export default router;
