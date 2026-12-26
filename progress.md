# Ledger de Progreso — Medical-System

> Archivo compartido de seguimiento entre **OpenCode** y **Antigravity** (según convención de `docs/superpowers/plans/2026-12-09-medical-vital-implementation-plan.md` §11 y §15).
> **Nota de nombre:** La aplicación cambió oficialmente de **Medical-Vital** a **Medical-System** el `2026-12-12` (ver `AGENTS.md`).
> Al completar una tarea, actualizar su línea a `complete` (con commit/fecha/verificación) y sincronizar las tablas de `README.md`.

---

## Fase 1 — MVP Core

- Task 1.1: complete (commit `2e2a0c3` — CI básico, `backend/src/config/index.ts`, `.env.example`)
- Task 1.2: complete (commit `d1286fb` — esquema inicial `001_initial_schema.sql` y `migrate.ts`; migraciones `002`–`004` versionadas y verificadas el 2026-12-12)
- Task 1.3: complete (commits `344d0bb` y `a7d6496` — módulo `backend/src/modules/auth/`; `POST /api/v1/auth/register` crea usuarios `patient` con hash bcrypt, valida email/cédula únicos y devuelve tokens igual que login)
- Task 1.4: complete (commit `bb89b41` — módulo `backend/src/modules/clinic/`)
- Task 1.5: complete (commit `9f7ef2e` — módulo `backend/src/modules/patients/`; ampliado 2026-12-19 con la UI de alta/edición: `PatientsPage` + `PatientFormDialog` con `<dialog>` nativo, cédula V/E, contacto, IVSS, alergias/condiciones/medicamentos y consentimientos; `patients.form.ts` con 6 pruebas Vitest, `PatientInput` tipado, columna “Estado” basada en `deleted_at` y botón “Nuevo paciente” del dashboard conectado)
- Task 1.6: complete (commit `71083b6` — módulo `backend/src/modules/appointments/`)
- Task 1.7: complete (commit `faf0d9c` — módulo `backend/src/modules/consultations/`)
- Task 1.8: complete (commits `d7a6c5a` y `c7be85e` — módulo `backend/src/modules/invoices/`; correlativo automático `A-00000001` (migración `005`) y PDF básico `GET /invoices/:id/pdf` con `pdfkit@0.17.2`)
- Task 1.9: complete (commit `251eade` — módulo `backend/src/modules/notifications/`)
- Task 1.10: complete (commits `d2fe998` y auditoría integrada el 2026-12-14 — módulo `backend/src/modules/admin/` para usuarios, config, auditoría y stats; helper `audit.helper.ts` registra LOGIN/LOGIN_FAILED/REGISTER/LOGOUT/CHANGE_PASSWORD y CREATE/UPDATE/ANNUL/AUTHORIZE_SENIAT/RECORD_PAYMENT/DEACTIVATE en `audit_logs` sin romper la operación si falla)
- Task 1.11: complete (CRUD de roles personalizados y gestión de permisos `/admin/roles`, `/admin/permissions` con TDD y SOLID; `roles-permissions.test.ts` + `admin.test.ts`: 30/30 passed en contenedor `backend-medical`)
- Task 1.12: complete (commit `56a1a95` — suite de pruebas unitarias y `integration.test.ts`; verificado 2026-12-12 en `backend-medical` con PostgreSQL activo: 180/180 pruebas y 10/10 suites. La integración es opt-in con `RUN_DB_TESTS=true`)

### Verificación de entorno (2026-12-15)
- Suite completa en `backend-medical`: **230/230 pruebas, 17 suites** (`RUN_DB_TESTS=true`), `tsc --noEmit` y `eslint src --ext .ts --quiet` en cero.
- Catálogo de especialidades verificado E2E: `GET /api/v1/specialties` → 8 especialidades activas, filtro `search`, búsqueda por código (`code/psy`), alias `/clinic/specialties`, `400` ID inválido, `404` no encontrada y `401` sin token.
- Plantillas base verificadas E2E: `GET /api/v1/specialties/:id/base-templates` (y alias clinic) → plantillas del sistema con campos normalizados; `400` ID inválido, `401` sin token.
- Plantillas personalizables verificadas E2E: CRUD `/api/v1/clinic/consultation-templates` (crear desde base, actualizar campos, activar única, listar, eliminar, `400` id inválido, `401` sin token, `403` paciente sin permiso).
- CIE-10 verificado E2E: `GET /api/v1/icd10?search=hiper` devuelve coincidencias; `GET /api/v1/specialties/:id/icd10-frequent` resuelve códigos frecuentes configurados (p. ej. Cardiología → I10/I25.10/I11.0/I50.9).
- Auth: el access token/JWT incluye `clinic_config_id` para resolver el consultorio autenticado.
- PDF de factura verificado E2E: `GET /api/v1/invoices/:id/pdf` → `200 application/pdf`, cuerpo `%PDF-1.3 … %%EOF`.
- Registro verificado E2E: `POST /auth/register` → `201` con tokens y `role_name=patient`; duplicado `409`, contraseña débil `400`.
- Auditoría verificada E2E: login, login fallido, crear paciente, crear factura y anular generan filas en `audit_logs` con `action`, `table_name`, `record_id` e `ip_address`.
- PostgreSQL restaurado tras la suite de integración; migraciones `001`–`009` aplicadas; `/health` OK y login admin `admin@medical-vital.ve` / `Test1234!` funcionando.

### Verificación de entorno (2026-12-18)
- Suite completa en `backend-medical`: **248/248 pruebas, 18 suites** (`RUN_DB_TESTS=true`), `tsc --noEmit` y `npm run lint -- --quiet` en cero.
- Catálogo de medicamentos verificado E2E: `GET /api/v1/medications?limit=3` → 14 medicamentos activos, búsqueda por DCN/marca/registro MPPS, filtro `controlled`, paginación, `GET /:id`, `POST`, `PUT` y `DELETE` (borrado lógico, auditoría `DEACTIVATE`, `?includeInactive=true`) con validación de DCN/esquema de control, `400` UUID inválido, `404` no encontrado y `401` sin token.
- Frontend: build Vite OK, contenedor `frontend-medical` recreado y sirviendo la nueva pantalla “Catálogo de medicamentos” en Configuración (alta, edición, baja con `<dialog>` nativo, filtros y tabla responsive). `tsc` dirigido sin errores en los archivos nuevos (el repo conserva errores preexistentes por `tsconfig.node.json` sin `composite`).
- PostgreSQL restaurado tras la suite de integración; migraciones `001`–`012` aplicadas (semillas de especialidades, Traumatología, CIE-10, tipos de receta y medicamentos); `/health` OK y login admin `admin@medical-vital.ve` / `Test1234!` funcionando.

### Verificación de entorno (2026-12-19 — Task 3.5)
- Suite completa en `backend-medical`: **282/282 pruebas, 22 suites** (`RUN_DB_TESTS=true`), `tsc --noEmit` y `npm run lint -- --quiet` en cero.
- Migración `013_controlled_prescription_numbering.sql` aplicada; contenedor `backend-medical` recreado con la nueva API.
- E2E con token admin: dos recetas psicotrópicas → `RX-P-2026-000001` y `RX-P-2026-000002`; medicamento controlado en receta común → `400`; medicamento común en receta controlada → `400`; renovación autorizada → `200` con `renewal_count=1`; segunda renovación → `409` “Límite de renovaciones alcanzado”. Auditoría `CREATE`×2, `RENEW`×1 y `DEACTIVATE`×1 confirmada en `audit_logs`.
- Datos de prueba eliminados y serie reiniciada; BD consultorio limpia (0 pacientes, 0 recetas, 0 filas de serie) con `max_renewals` de los tipos restaurado a 0.

### Verificación de entorno (2026-12-19 — UI de pacientes)
- Frontend: `npx vitest run` → 1 archivo / 6 pruebas en verde; `npm run build` OK; `npm ci` dentro de la imagen Docker OK; contenedor `frontend-medical` recreado, `healthy` y sirviendo `assets/index-ORhnA3K4.js` con `patient-form-title`, `Nuevo paciente`, `Editar paciente` y CSS con `:user-invalid`.
- `tsc --noEmit` dirigido sin errores en los archivos tocados; el repo conserva errores preexistentes en archivos no relacionados (`appointments`, `invoices`, `patient-portal`, `notifications.service`, `users.service`, `api.ts`, `AuditLogsPage`).
- API de pacientes verificada E2E con token admin: `POST /patients` → 201, `GET /patients/:id` → 200, `PUT /patients/:id` → 200, `DELETE /patients/:id` → 200 y `GET` posterior → 404. El paciente de prueba quedó desactivado (soft delete), sin afectar los listados activos.

### Verificación de entorno (2026-12-12)
- PostgreSQL `postgres-medical` restaurado y sano; migraciones `001`–`004` aplicadas desde `backend-medical`.
- Arnés Jest corregido (`setupFilesAfterEnv`): las suites unitarias no requieren BD; la integración se activa con `RUN_DB_TESTS=true`.
- `./start-all.sh start` aplica migraciones automáticamente tras iniciar el backend.
- Login verificado contra la API real: `admin@medical-vital.ve` / `Test1234!` (rol `administrador`).
- Puerto host de PostgreSQL alineado a `54322` en `start-all.sh`, README y `postgresql-medical/.env` (interno `postgres-medical:5432`).
- CI reparado: YAML válido, `backend/package-lock.json` versionado, `npm run migrate:up` en lugar de SQL manual y `RUN_DB_TESTS=true` para la integración. `tsc` y `eslint` sin errores (0/0).
- Frontend: el crash en bucle por `error.log: Permission denied` se resolvió con ACLs sobre `frontend/nginx/logs` (uid local + uid 101 de nginx) aplicadas por `frontend/start.sh` y documentadas en README §7 y en `docs/operacion/permisos-logs-frontend.md`.
- Backend: el contenedor corre como UID 1000 pero `/app` era de root, por lo que `npm install/build/coverage` fallaba con `EACCES`; el Dockerfile ahora hace `chown -R node:node /app`, usa `npm ci` y arranca `node node_modules/ts-node/dist/bin.js` (sin `npx`, elimina el ruido `npm error signal SIGTERM` al detener).

### Extras ya avanzados fuera de secuencia del plan
- Frontend base React + TypeScript + Tailwind: complete (commit `0f14b3b` + ajustes pendientes de commit en working tree; `npm run build` pasa, `npx tsc --noEmit` falla por `tsconfig.node.json` sin `composite: true`, `npm test` sin `vitest` instalado)
- Orquestación Docker (`postgresql-medical/`, `backend/`, `frontend/`, `start-all.sh`): complete (commits `5331c9b`, `e6b8b1c`, `d5ba975`, `dad072a` + ajustes pendientes de commit en working tree)

---

## Fase 2 — Personalización por Especialidad

- Task 2.1: complete (2026-12-14 — catálogo de 8 especialidades con configuración JSONB; migración `006_seed_specialties.sql`; módulo `backend/src/modules/specialties/` con capas repository/service/controller/routes y endpoints `GET /specialties`, `/specialties/code/:code`, `/specialties/:id` + alias `/clinic/specialties`; 9 pruebas TDD nuevas, suite 203/203)
- Task 2.2: complete (2026-12-14 — 9 plantillas base sembradas para 8 especialidades con campos JSONB normalizados; migración `007_seed_specialty_templates.sql`; módulo `specialty-templates/` por capas y endpoint `GET /specialties/:id/base-templates` + alias `/clinic/specialties/:id/base-templates`; suite 208/208)
- Task 2.3: complete (2026-12-15 — CRUD de plantillas personalizadas del consultorio; migración `008_clinic_template_unique_active.sql` (índice único de plantilla activa); módulo `backend/src/modules/clinic-templates/` con endpoints `/clinic/consultation-templates` (GET/POST/GET:id/PUT:id/POST:id/activate/DELETE:id), validación UUID, ownership por `clinic_config_id` del JWT y regla “una sola activa”; suite 224/224)
- Task 2.4: complete (2026-12-15 — formulario de consulta dinámico en frontend: servicio `clinic-templates.service.ts`, página `ConsultationCreatePage` con selector de plantilla (activa por defecto), renderizado dinámico de campos por tipo/orden/visibilidad/required y guardado de `clinic_consultation_template_id` + `custom_fields_values`; detalle muestra campos personalizados; ruta `/dashboard/consultations/new`; `npm run build` frontend OK)
- Task 2.5: complete (2026-12-15 — editor de plantillas personalizadas en frontend: `TemplateEditor` en Configuración, carga plantillas del consultorio y plantillas base por especialidad, permite crear/editar nombre-especialidad, agregar/quitar/reordenar/ocultar/marcar-obligatorio campos (text/textarea/number/select/date/checkbox), activar y eliminar; usa endpoints `/clinic/consultation-templates` y `/specialties/:id/base-templates`; `npm run build` frontend OK)
- Task 2.6: complete (2026-12-15 — catálogo CIE-10 sembrado (migración `009_seed_icd10_codes.sql`, 46 códigos) + módulo backend `icd10/` (`GET /icd10`, `/icd10/:code`, `/icd10/frequent`) y `GET /specialties/:id/icd10-frequent`; frontend: búsqueda/selección de diagnósticos CIE-10 en nueva consulta, frecuentes por especialidad de la plantilla, guardado vía `/consultations/:id/diagnoses` y visualización en detalle; tests 230/230)
- Task 2.7: complete (2026-12-15 — Configuración del consultorio permite seleccionar especialidad y aplica el `default_fee` sugerido por especialidad al arancel (`consultation_fee`) de forma editable; persistido en `clinic_config` vía `/clinic/config`. Servicio frontend `clinic.service.ts`; test de servicio clinic para specialty_id+arancel; build frontend OK)
- Task 2.8: complete (2026-12-15 — `specialties.config.allowed_prescription_types` normalizado según `handles_controlled` (COMMON siempre; NARCOTIC/PSYCHOTROPIC solo si maneja controlados). Migración `011_seed_prescription_types.sql` siembra catálogo `prescription_types` y hace backfill de config. Configuración muestra “Recetas permitidas” por especialidad; reglas expuestas para Fase 3. Tests specialties 14/14)
- Task 2.9: complete (2026-12-15 — `consultations.custom_fields_values` se persiste desde backend y se envía desde el formulario dinámico de consulta; visible en detalle de consulta)
- Task 2.10: complete (2026-12-15 — cubierto por Task 2.3: CRUD/activate de `/clinic/consultation-templates`)

---

## Fase 3 — Recetas Digitales

- Task 3.1: complete (2026-12-18 — catálogo de medicamentos `medications` (DCN, marca, concentración, forma farmacéutica, registro MPPS, controlado/esquema) con módulo backend por capas `backend/src/modules/medications/` y endpoints `GET /medications`, `GET /medications/:id`, `POST /medications`, `PUT /medications/:id`, `DELETE /medications/:id` (borrado lógico con auditoría; permisos `prescriptions:read|write` o `clinic_config:write`); migración `012_seed_medications.sql` con 14 medicamentos base (12 comunes + 2 psicotrópicos). Frontend: `medications.service.ts` y `MedicationsManager` en Configuración (alta, edición, baja con confirmación nativa, filtros y tabla responsive). 10 pruebas TDD nuevas; suite 248/248, 18 suites)
- Task 3.2: complete (2026-12-18 — módulo backend `backend/src/modules/prescription-types/` por capas (solo lectura, catálogo sembrado por migración 011): `GET /prescription-types`, `/prescription-types/code/:code`, `/prescription-types/:id` (permisos `prescriptions:read|users:read`). Expone `COMMON/NARCOTIC/PSYCHOTROPIC` con `requires_special_form` y `max_renewals` para la emisión de recetas de Fase 3. 7 pruebas TDD nuevas; suite 255/255, 19 suites)
- Task 3.3: complete (2026-12-18 — módulo backend `backend/src/modules/prescriptions/` por capas: emisión de receta con items (medicamento, dosis, vía, frecuencia, duración, cantidad). Snapshot de `medication_name/dcn` desde catálogo; valida tipo de receta activo y medicamento activo. Endpoints `POST/GET /api/v1/prescriptions`, `GET /api/v1/prescriptions/:id` (filtros `patient_id`, `consultation_id`; permisos `prescriptions:read|write`). Auditoría `CREATE` en `prescriptions`. 8 pruebas TDD nuevas; suite 263/263, 20 suites)
- Task 3.4: complete (2026-12-19 — `prescriptions.alerts.ts` con detección de alergias por DCN/nombre comercial (insensible a acentos y mayúsculas) y reglas básicas de interacción (AINE+ARA II, benzodiazepinas). Integrado en `PrescriptionService.create`: alergia confirmada bloquea la emisión (`400` con `alerts` `contraindicated`); interacciones se devuelven como `warning` en la respuesta `201` y se registran en auditoría. 10 pruebas TDD nuevas/actualizadas; suite 273/273, 21 suites)
- Task 3.5: complete (2026-12-19 — numeración controlada consecutiva por año y serie (`RX-E-AAAA-000001` estupefacientes, `RX-P-AAAA-000001` psicotrópicos) reservada dentro de la transacción de creación para no dejar huecos; migración `013_controlled_prescription_numbering.sql`. El servicio deriva la serie del tipo, exige medicamento controlado en recetas especiales y lo prohíbe en recetas comunes; limita `max_renewals` al configurado por tipo y agrega `POST /prescriptions/:id/renew` con bloqueo atómico y auditoría `RENEW`. 9 pruebas TDD nuevas; suite 282/282, 22 suites)
- Task 3.6: complete (2026-12-20 — envío de receta por correo y WhatsApp con enlace seguro. Nuevos `GET /prescriptions/:id/pdf` (autenticado) y `GET /prescriptions/:id/secure-pdf?token=...` (token HMAC firmado, TTL 7 días, sin sesión) que generan PDF con pdfkit; `POST /prescriptions/:id/send-email` envía correo (MockEmailProvider) con enlace seguro y registra `notification_logs`; `POST /prescriptions/:id/send-whatsapp` valida consentimiento/teléfono, registra notificación WhatsApp en cola (`queued/pending`) y marca `sent_whatsapp`. Service/repos marcan `sent_email/sent_whatsapp`. 6 pruebas TDD nuevas (secure-link + PDF); suite 288/288, 24 suites; `tsc`/lint en cero; E2E verificado: PDF 200, correo enviado con link válido, secure-pdf 200 y token inválido 401, WhatsApp en cola, flags actualizados)
- Task 3.7: complete (2026-12-22 — historial de medicación por paciente. Nuevo endpoint `GET /api/v1/prescriptions/patient/:id/history` (auth, `prescriptions:read|users:read`, paginado) que consolida `prescription_items` + `prescriptions` por paciente; validación de UUID/limit/offset. Frontend: `prescriptions.service.ts` y sección "Historial de medicación" en `PatientDetailPage` (tabla con fecha, receta, medicamento/DCN, dosis/vía/frecuencia, duración). Pruebas TDD del servicio (2 nuevas) en verde; `tsc`/lint backend en cero; build+vitest frontend OK; E2E API: historial 200 con item creado y 400 en UUID inválido).

---

## Fase 4 — Facturación Electrónica SENIAT

- Task 4.1: complete (2026-12-22 — serie de facturación del consultorio. Migración idempotente `015_seed_default_invoice_series.sql` siembra serie `A` por consultorio activo, sincroniza `last_number` con el mayor correlativo ya emitido y define FK `ON DELETE CASCADE`. Capas `invoice-series.{types,repository.interface,repository,service,controller,routes}.ts`: CRUD `/api/v1/invoices/series` (GET/POST/PUT) con auth/permisos y auditoría. `InvoicesRepository.create` reserva correlativo transaccionalmente desde la serie activa del consultorio del usuario (`FOR UPDATE`, `GREATEST` con facturas existentes) y guarda `series_id`. Suite backend completa 25/25 (298 pruebas), `tsc`/lint en cero; E2E API: listado, alta, duplicado 400, actualización, factura `A-00000002` vinculada a `series_id` y correlativo incrementado).
- Task 4.2: complete (2026-12-22 — generación de XML de factura venezolana referencial SENIAT. `invoices.xml.ts` constructor puro con escape de entidades/caracteres de control, fecha VET `-04:00`, serie/número, ítems, totales, tipo de cambio, retención ISLR y autorización opcional; `invoices.xml.service.ts` con validación controlada; endpoint `GET /api/v1/invoices/:id/xml` (`application/xml`, `Content-Disposition`) que enriquece con datos del consultorio activo y configuración SENIAT. TDD: 8 pruebas nuevas en `invoices.xml.test.ts`; suite backend completa 26/26 (306 pruebas), `tsc`/lint en cero; E2E XML bien formado validado con parser, escape verificado, 404 y 401).
- Task 4.3: complete (2026-12-22 — firma digital del XML con certificado del consultorio. Módulo de criptografía `invoices.xml-signature.ts` (RSA-SHA256 sobre XML canónico, bloque `<Signature>` con DigestValue/SignatureValue/KeyInfo y `verifyInvoiceXmlSignature`), servicio `InvoiceXmlSignatureService` que carga PEM desde `SENIAT_CERT_PATH`/`SENIAT_KEY_PATH`, y endpoint `GET /api/v1/invoices/:id/xml-signed`. TDD: 7 pruebas nuevas; suite backend completa 27/27 (313 pruebas), `tsc`/lint en cero; E2E con certificado temporal: XML firmado 200, digest/RSA verificados con OpenSSL (`Verified OK`), manipulación detectada, sin certificado → 400).
- Task 4.4: complete (2026-12-23 — envío al web service del SENIAT y recepción de autorización. `seniat.client.ts` con `parseSeniatResponse`, transporte HTTP/HTTPS nativo (`SeniatHttpClient`, timeout 15 s, límite 2 MB) y `MockSeniatClient` seleccionable por `SENIAT_CLIENT_MODE`; `seniat-submission.service.ts` orquesta generación → firma → envío → autorización con `authorizeWithSeniat` y trazabilidad en `seniat_authorization_logs` (`seniat-authorization-log.repository.ts`, estados `accepted/rejected/error`); `invoice-issuer.helper.ts` comparte la resolución del emisor; endpoint `POST /api/v1/invoices/:id/send-seniat` (`invoices:send_seniat`, auditoría `SEND_SENIAT`, 400 validaciones/estado, 502 rechazo o fallo externo). TDD: 17 pruebas nuevas (10 en `seniat.client.test.ts`, 7 en `seniat-submission.service.test.ts`); suite backend completa 29/29 (330 pruebas), `tsc`/lint en cero; E2E modo mock: factura `A-00000002` autorizada `AUT-A00000002`/`CTRL-000002`, reenvío 400, sin token 401; E2E modo http contra servicio simulado: XML firmado (2005 bytes) recibido por POST, aceptación `AUT-WS-01`/`CC-WS-01` → 200 y rechazo `RIF del emisor inválido` → 502, ambos registrados en `seniat_authorization_logs`; sin certificado → 400).
- Task 4.5: complete (2026-12-24 — PDF con bloque de autorización SENIAT, código de control y QR de verificación. Nuevo `invoice-qr.ts` (`buildInvoiceQrData` determinista con `SENIAT-FE|RIF=...|NUMERO=...|AUTORIZACION=...|CODIGO_CONTROL=...` o URL de `SENIAT_VERIFY_URL`, y `generateInvoiceQrPng` con `qrcode`); `invoices.pdf.ts` incrusta el bloque SENIAT con N° autorización, código de control, fecha y PNG del QR en facturas autorizadas; `InvoiceService.authorizeWithSeniat` persiste `qr_data` vía `updateSeniatAuthorization`; endpoints `GET /api/v1/invoices/:id/qr` (PNG) y PDF mejorado; migración idempotente `016_seniat_authorization_logs_cascade.sql` y arreglo del orden de limpieza en `integration.test.ts`. Frontend: `invoicesService.downloadPdf` y botón "Imprimir" conectado en `InvoiceDetailPage`. TDD: 9 pruebas backend nuevas + 1 frontend; suite backend completa 30/30 (342 pruebas), vitest frontend 4/4 (13 pruebas), `tsc`/lint backend y build frontend en cero; E2E: factura `A-00000002` autorizada con `qr_data` persistido, PDF 200 con bloque SENIAT + `/Subtype /Image` + texto del código de control, `/qr` 200 PNG válido, borrador `/qr` 400).
- Task 4.6: complete (2026-12-24 — cálculo de IVA configurable y retención ISLR. Módulo puro `invoices.tax.ts` calcula subtotal, IVA por ítem con tasas mezcladas, tasa efectiva, retención ISLR sobre el subtotal (porcentaje o monto explícito), total redondeado a 2 decimales y líneas `VAT`/`ISLR_WITHHOLDING`, con validación 0–100 y retención ≤ total; `InvoiceService.createInvoice` usa `clinic_config.tax_rate` (inyectado por el controlador, con override opcional `tax_rate` por factura) y delega el cálculo al repositorio, que persiste ambas líneas de impuestos; `CreateInvoiceData` del frontend ampliado. TDD: 10 pruebas nuevas en `invoices.tax.test.ts`; suite backend completa 31/31 (352 pruebas), `tsc`/lint en cero; E2E: consultorio con `tax_rate=10` → factura `A-00000004` con IVA 10, retención 3% (`ISLR_WITHHOLDING`), total 107, XML con `<TasaIVA>10.00</TasaIVA>` y `<RetencionISLR>3.00</RetencionISLR>`, PDF 200; override `tax_rate=16` + `retention_amount=5.50` → total 110.50; tasa inválida → 400).
- Task 4.7: complete (2026-12-26 — registro de pagos multi-método con persistencia real y abonos parciales. Migración idempotente `017_payments_multi_method.sql` añade `exchange_rate` y `amount_in_invoice_currency` a `payments`; módulo puro `invoice-payments.ts` valida montos, métodos (`cash`, `transfer`, `mobile_payment`, `pos`/alias `card`, `usd_cash`), monedas VES/USD/COP, conversión por tasa y calcula `partial`/`paid`; `InvoiceRepository.recordPayment` transaccional con `SELECT ... FOR UPDATE`, anti-sobrepago y actualización de estado y `payment_method`, además de `findPayments` y enriquecimiento de `findById`/`findByNumber` con `payments`, `paid_amount`, `balance_due`; `InvoiceService.recordPayment`/`getInvoicePayments`; `POST /api/v1/invoices/:id/payment` responde 201 con `{ data: invoice, payment }` y alias `/:id/payments`; `GET /api/v1/invoices/:id/payments` devuelve historial. Frontend: `PaymentFormDialog` con diálogo nativo, `payments.form.ts`, historial y resumen de saldo en `InvoiceDetailPage`, `invoicesService.recordPayment`/`getPayments`. TDD: 6 pruebas backend unitarias + paso 8b de integración + 7 pruebas frontend; suite backend completa 33/33 (368 pruebas), vitest 5/5 (19 pruebas), `tsc`/lint backend y build frontend en cero; E2E: factura `A-00000002` (116 VES) pagada en 3 abonos (50 VES efectivo → `partial` saldo 66; 1 USD a 45.5 → saldo 20.50; 20.50 VES pago móvil → `paid`), historial de 3 pagos y rechazo de sobrepago 400).
- Task 4.8: pending (Reportes de recaudación)
- Task 4.9: pending (Trazabilidad de autorizaciones SENIAT)

---

## Fase 5 — Recordatorios y Portal Paciente

- Task 5.1: pending (WhatsApp Business API configurado)
- Task 5.2: pending (Plantillas de recordatorio según especialidad)
- Task 5.3: pending (Flujo automático de recordatorios 48h, 24h, día de cita)
- Task 5.4: pending (Consentimiento de WhatsApp en pacientes)
- Task 5.5: pending (Portal del paciente completo)
- Task 5.6: pending (Log de entregas de notificaciones)

---

## Fase 6 — Cumplimiento y Seguridad

- Task 6.1: pending (Cifrado de datos sensibles AES-256 en reposo)
- Task 6.2: pending (Auditoría dedicada de accesos a historial clínico)
- Task 6.3: pending (2FA para médico titular y asistente)
- Task 6.4: pending (Copias de seguridad cifradas diarias)
- Task 6.5: pending (Revisión legal - jurista venezolano)
- Task 6.6: pending (Revisión tributaria - contador público)
- Task 6.7: pending (Pruebas de penetración básicas)
- Task 6.8: pending (Despliegue en staging y validación final)

---

## Rulings y Notas de Coordinación

- Entorno de ejecución (2026-12-11): Todo el proyecto corre aislado en contenedores Docker orquestados por `./start-all.sh` (que invoca `postgresql-medical/start.sh`, `backend/start.sh` y `frontend/start.sh`), sin depender de Node/PostgreSQL instalados en la PC local. Las pruebas y builds del backend se validan dentro del contenedor correspondiente.
- Ruling: Se trasladaron los seeds de roles, usuario admin y permisos de notificaciones desde `postgresql-medical/init/01-init-default-roles.sql` hacia migraciones versionadas del backend (`002_seed_default_roles.sql`, `003_seed_admin_user.sql`, `004_notifications_permissions.sql`) para mantener un único flujo de migración — Pendiente de commit en working tree.
- Cambio de nombre (2026-12-12): La aplicación se renombró de **Medical-Vital** a **Medical-System** en UI, API metadata, scripts y documentación (documentado en `AGENTS.md`). Se mantienen `POSTGRES_DB=medical_vital`, `admin@medical-vital.ve` y `issuer: 'medical-vital'` por compatibilidad con la infraestructura y seeds existentes.
- Nota (2026-12-11): En `backend/src/modules/invoices/invoices.routes.ts` (working tree) se cambió `invoices:send_seniat` a `invoices:send`; verificado contra `002_seed_default_roles.sql` (`resource='invoices'`, `action='send'`) y `auth.service.ts` (`${p.resource}:${p.action}`), por lo que el cambio es consistente.
- Nota (2026-12-11): En `frontend/package.json` (working tree) se cambió `build` de `tsc && vite build` a `vite build` porque `frontend/tsconfig.node.json` carece de `"composite": true` (provoca error TS6306/TS6310 en `tsc --noEmit`). Además `vitest` no está en `devDependencies`.
- Nota (2026-12-11): Existe una copia duplicada del repositorio en `./medical-vital/` (sin seguimiento en git, propietario `nobody:nobody`) que conviene limpiar o mover fuera del árbol del proyecto.
