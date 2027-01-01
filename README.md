# Medical-System — Consultorio Médico Especializado (Venezuela)

> **Nota de cambio de nombre:** Esta aplicación cambió su nombre de **Medical-Vital** a **Medical-System** (`2026-12-12`).
>
> Plataforma de gestión médica para consultorios especializados individuales en Venezuela.
> Cubre pacientes, citas, consultas clínicas con plantillas personalizadas por especialidad,
> recetas digitales, facturación electrónica SENIAT y recordatorios por WhatsApp Business.

---

## 📋 Tabla de Contenidos

- [🎯 Alcance del Proyecto](#-alcance-del-proyecto)
- [📁 Estructura de Directorios](#-estructura-de-directorios)
- [✅ Features Implementados](#-features-implementados)
- [🗺️ Roadmap y Features Pendientes](#️-roadmap-y-features-pendientes)
- [🚀 Cómo Ejecutar el Proyecto](#-cómo-ejecutar-el-proyecto)
- [🔐 Variables de Entorno](#-variables-de-entorno)
- [🛠️ Tecnologías](#️-tecnologías)
- [📄 Documentación Técnica](#-documentación-técnica)
- [🧪 Metodología de Desarrollo](#-metodología-de-desarrollo)

---

## 🎯 Alcance del Proyecto

Medical-System está diseñado para un **consultorio médico especializado individual** en Venezuela.
Un solo médico especialista configura su especialidad una vez y el sistema se adapta
automáticamente con:

- Plantillas de consulta específicas de su especialidad
- Aranceles de referencia en moneda configurable (VES, USD, COP)
- Tipos de receta permitidos según la especialidad (común, estupefaciente, psicotrópico)
- Códigos CIE-10 frecuentes de su área
- Signos vitales relevantes por especialidad
- Mensajes de recordatorio personalizados

### Roles del Sistema

| Rol | Descripción |
|-----|-------------|
| **Administrador** | Configuración general, gestión de usuarios, reportes globales, auditoría completa |
| **Médico Titular** | Dueño del consultorio, agenda, consultas, recetas, facturas, configuración del consultorio |
| **Asistente / Secretario** | Agenda de citas, registro de pacientes, facturación, envío de recordatorios |
| **Paciente** | Portal web: ver citas próximas, descargar recetas y facturas |

Los roles son **personalizables**: el administrador puede crear nuevos roles y asignar
permisos granulares (recurso + acción) a cada uno.

---

## 📁 Estructura de Directorios

```
medical-system/
├── AGENTS.md                         # Instrucciones y contexto compartido para agentes de IA (OpenCode, Antigravity)
├── progress.md                       # Ledger compartido de progreso por tarea
├── backend/                          # API REST (Node.js + TypeScript + Express)
│   ├── migrations/                   # Migraciones SQL versionadas
│   │   └── 001_initial_schema.sql    # Esquema inicial completo (16 tablas)
│   ├── scripts/                      # Scripts de utilidad (migraciones, seeds)
│   │   └── migrate.ts                # Ejecutor de migraciones (up/status/down)
│   ├── src/
│   │   ├── config/                   # Configuración de la aplicación (variables de entorno)
│   │   │   └── index.ts              # Cargador tipado de variables de entorno
│   │   ├── index.ts                  # Punto de entrada (Express, salud, middleware de errores)
│   │   └── modules/                  # Módulos por dominio de negocio
│   │       ├── auth/                 # Autenticación (login, refresh, logout, change-password)
│   │       ├── patients/             # Gestión de pacientes (cédula V/E, IVSS, consentimientos)
│   │       ├── appointments/         # Agenda de citas (UTC-4, estados, recordatorios)
│   │       ├── consultations/        # Consultas clínicas (plantillas dinámicas, CIE-10)
│   │       ├── prescriptions/        # Recetas digitales (común, controladas, envío)
│   │       ├── invoices/             # Facturación electrónica SENIAT
│   │       ├── seniat/               # Integración con web service del SENIAT
│   │       ├── notifications/        # Notificaciones (WhatsApp Business, correo, SMS)
│   │       └── audit/                # Auditoría de accesos a datos clínicos
│   ├── .env.example                  # Plantilla de variables de entorno
│   ├── Dockerfile                    # Imagen del backend (Node 26 Alpine, LTS)
│   ├── .dockerignore
│   ├── package.json
│   └── tsconfig.json
├── frontend/                           # Frontend React + TypeScript + Tailwind CSS
│   ├── src/
│   │   ├── components/ui/            # Componentes base (button, input, card, table, etc.)
│   │   ├── pages/                    # Páginas de la aplicación
│   │   │   ├── auth/                 # Autenticación (login, registro)
│   │   │   ├── dashboard/            # Panel de control
│   │   │   ├── patients/             # Gestión de pacientes
│   │   │   ├── appointments/         # Agenda de citas
│   │   │   ├── consultations/        # Consultas clínicas
│   │   │   ├── invoices/             # Facturación electrónica
│   │   │   ├── settings/             # Configuración y auditoría
│   │   │   └── patient-portal/       # Portal del paciente
│   │   ├── services/                 # Servicios de API
│   │   ├── hooks/                    # Hooks personalizados
│   │   ├── lib/                      # Utilidades
│   │   ├── types/                    # Tipos TypeScript
│   │   ├── App.tsx                   # Componente principal con rutas
│   │   ├── main.tsx                  # Punto de entrada
│   │   └── index.css                 # Estilos base con Tailwind
│   ├── index.html
├── postgresql-medical/               # Base de datos PostgreSQL (contenedor Docker)
│   ├── config/                       # Configuración de PostgreSQL
│   │   ├── postgresql.conf           # Configuración (auditoría, TLS, memoria, zona horaria)
│   │   └── pg_hba.conf               # Control de acceso por host (scram-sha-256)
│   ├── data/                         # Almacenamiento persistente (volumen, excluido de git)
│   ├── init/                         # Scripts de inicialización (primer arranque)
│   │   └── 01-init-default-roles.sql # Roles por defecto y permisos iniciales
│   ├── Dockerfile                    # Imagen PostgreSQL 16 Alpine endurecida
│   ├── docker-compose.yml            # Orquestación con persistencia y seguridad
│   ├── .env                          # Variables de entorno (no commiteado)
│   ├── .gitignore
│   └── start.sh                      # Script de gestión (start/stop/restart/status/logs/down/clean)
├── docs/                             # Documentación técnica y de producto
│   ├── specs/                        # Especificaciones de diseño
│   │   └── 2026-12-09-medical-vital-design.md
│   └── plans/                        # Planes de implementación
│       └── 2026-12-09-medical-vital-implementation-plan.md
├── .github/workflows/                # CI/CD (GitHub Actions)
│   └── ci.yml                        # Lint, build, pruebas con PostgreSQL, seguridad
├── .gitignore                        # Reglas de exclusión (datos, .env, node_modules, etc.)
├── README.md                         # Este archivo
└── skills/                           # Skills locales del entorno OpenCode (no parte del proyecto)
```

### Función de cada directorio principal

| Directorio | Función |
|------------|---------|
| `backend/` | Código fuente del servidor API REST. Contiene lógica de negocio, rutas, configuración y migraciones. |
| `backend/migrations/` | Archivos SQL versionados que definen el esquema de la base de datos. Se ejecutan en orden. |
| `backend/scripts/` | Scripts de utilidad para operaciones de base de datos (ej. ejecutar migraciones). |
| `backend/src/config/` | Carga y validación de variables de entorno. Exporta un objeto `config` tipado. |
| `backend/src/modules/` | Cada subdirectorio es un dominio de negocio independiente (auth, patients, invoices, etc.). |
| `frontend/` | Frontend React + TypeScript + Tailwind CSS con interfaz de usuario completa. |
| `frontend/src/components/ui/` | Componentes base de UI (button, input, card, table, badge, select, toast). |
| `frontend/src/pages/` | Páginas de la aplicación (auth, dashboard, patients, appointments, consultations, invoices, settings, patient-portal). |
| `frontend/src/services/` | Servicios de API para cada módulo del backend. |
| `frontend/src/hooks/` | Hooks personalizados (useAuth). |
| `frontend/src/lib/` | Utilidades (formato de moneda, fechas, cédula). |
| `postgresql-medical/` | Contenedor Docker de PostgreSQL 16 con configuración endurecida, auditoría y persistencia. |
| `postgresql-medical/config/` | Archivos de configuración de PostgreSQL (postgresql.conf, pg_hba.conf) montados como solo lectura. |
| `postgresql-medical/data/` | Volumen persistente donde PostgreSQL guarda físicamente las tablas y datos. **Excluido de git.** |
| `postgresql-medical/init/` | Scripts SQL que se ejecutan automáticamente en el primer arranque del contenedor (roles, permisos por defecto). |
| `docs/superpowers/specs/` | Especificaciones técnicas detalladas (arquitectura, modelo de datos, API, integraciones). |
| `docs/superpowers/plans/` | Planes de implementación por fases con tareas, entregables y criterios de aceptación. |
| `.github/workflows/` | Pipeline de CI/CD que ejecuta lint, build, pruebas y análisis de seguridad en cada push/PR. |

---

## ✅ Features Implementados

### Fase 1 — MVP Core (completada)

| Feature | Estado | Descripción |
|---------|--------|-------------|
| **Configuración CI/CD** | ✅ Hecho | GitHub Actions con lint, build, pruebas con PostgreSQL 16 y `npm audit` |
| **Estructura base del backend** | ✅ Hecho | Node.js + TypeScript + Express, servidor con rutas `/health` y `/api/v1` |
| **Variables de entorno tipadas** | ✅ Hecho | Cargador con validación para DB, JWT, SMTP, WhatsApp, SENIAT, BCV, cifrado |
| **Esquema de base de datos** | ✅ Hecho | 16 tablas: pacientes, citas, consultas, recetas, facturas, roles, permisos, notificaciones, auditoría, etc. |
| **Script de migraciones** | ✅ Hecho | `migrate.ts` con comandos `up`, `status`, `down` y tabla `schema_migrations` |
| **Contenedor PostgreSQL** | ✅ Hecho | PostgreSQL 16 Alpine con TLS, auditoría completa (`log_statement = 'all'`), zona horaria America/Caracas |
| **Roles y permisos personalizables** | ✅ Hecho | Modelo de roles dinámicos con permisos granulares (recurso + acción). 4 roles por defecto: administrador, medico_titular, asistente, patient |
| **Configuración del consultorio** | ✅ Hecho | Tabla `clinic_config` con nombre, RIF, especialidad, arancel, moneda (VES/USD/COP), tasa de IVA configurable, datos SENIAT |
| **Autenticación y roles personalizados** | ✅ Hecho | JWT access + refresh tokens, bcryptjs, middlewares de autenticación granular y registro público de pacientes (`POST /auth/register`) |
| **CRUD de pacientes** | ✅ Hecho | Backend con cédula V/E, consentimiento de datos (Ley de Protección de Datos), soft delete, filtros y paginación; UI de alta/edición con `<dialog>` nativo, validación accesible, contacto, IVSS, alergias/condiciones/medicamentos actuales y consentimientos |
| **Agenda de citas** | ✅ Hecho | Tabla `appointments` con validación de solapamiento, confirmar/cancelar/completar, zona horaria UTC-4, moneda configurable |
| **Consulta clínica básica** | ✅ Hecho | Tabla `consultations` con signos vitales, diagnósticos CIE-10, firma digital, reposo médico, plantillas personalizadas |
| **Facturación electrónica simple** | ✅ Hecho | Tabla `invoices` con cálculo automático de IVA, total, items, correlativo automático (`A-00000001`), PDF básico (`GET /invoices/:id/pdf`), autorización SENIAT, registro de pagos, monedas VES/USD/COP |
| **Serie de facturación del consultorio** | ✅ Hecho | Tabla `invoice_series` con serie por defecto `A`, gestión vía `/api/v1/invoices/series` (GET/POST/PUT) y reserva transaccional del correlativo al crear facturas (sin colisiones con numeración heredada) |
| **XML de factura electrónica (referencial SENIAT)** | ✅ Hecho | Constructor puro validado (`invoices.xml.ts`) + servicio `InvoiceXmlService`; descarga en `GET /api/v1/invoices/:id/xml` con emisor, receptor, ítems, totales, tipo de cambio, retención ISLR y autorización; firma RSA-SHA256 con certificado del consultorio en `GET /api/v1/invoices/:id/xml-signed` |
| **Servicios médicos y catálogo tributario IVA/ISLR** | ✅ Hecho | Servicios por médico (`/api/v1/medical-services`) con indicador `includes_iva` (precio con IVA incluido, desglosado al facturar); tasas IVA e ISLR con vigencia `effective_from`/`effective_to` (nulo = vigente) y CRUD en `/api/v1/tax-rates`; la factura toma la tasa IVA vigente, resuelve servidoramente nombre (único texto del concepto, sin descripción adicional), precio e IVA del servicio seleccionado y aplica ISLR solo si se solicita; gestor de tasas en `/dashboard/settings`, gestor de servicios en el menú principal «Servicios» (`/dashboard/services`) restringido a médicos con rol `medico_titular`, y selector de servicios en el formulario de facturas |
| **IVA configurable y retención ISLR** | ✅ Hecho | Cálculo puro validado (`invoices.tax.ts`) que toma `clinic_config.tax_rate` por defecto (override por factura/ítem), aplica retención ISLR sobre el subtotal (porcentaje o monto fijo) y persiste líneas `VAT` e `ISLR_WITHHOLDING` reflejadas en XML y PDF |
| **PDF con código de control y QR SENIAT** | ✅ Hecho | Bloque de autorización en `GET /api/v1/invoices/:id/pdf` con N° autorización, código de control, fecha y QR de verificación (`qrcode`); `qr_data` persistido al autorizar y descarga `GET /api/v1/invoices/:id/qr`; botón "Imprimir" conectado en el detalle de factura |
| **Reportes de recaudación** | ✅ Hecho | Módulo `reports` con `GET /api/v1/invoices/reports` (filtros por fecha, moneda, método y agrupamiento día/mes/método/moneda; totales, promedio, saldo pendiente, serie, desgloses y top clientes), exportación CSV en `GET /api/v1/invoices/reports/export` y reporte global `GET /api/v1/admin/reports`; pantalla `/dashboard/reports` con filtros, KPIs y descarga CSV |
| **Registro de pagos multi-método** | ✅ Hecho | Abonos parciales o totales en `payments` (efectivo, transferencia, Pago Móvil, tarjeta/POS, USD), conversión VES/USD/COP por tasa de cambio, estados `partial`/`paid`, `paid_amount` y `balance_due` en `GET /invoices/:id`, `POST /invoices/:id/payment` (alias `/payments`) y `GET /invoices/:id/payments`; diálogo de registro e historial en el detalle de factura con vista previa en vivo «Debe pagar» al ingresar monto y tasa (y sugerencia automática al cambiar de moneda) |
| **Monedas en la factura física y tasas vigentes** | ✅ Hecho | `clinic_config.invoice_currencies` configurable en `/dashboard/settings` (multi-select VES/USD/COP) junto al gestor de tasas `/api/v1/currency-rates` sobre `currency_rates`; `display_amounts` en todas las respuestas de facturas con tasa vigente directa, inversa o del último pago (sin montos inventados si falta tasa); bloque «TOTAL EN OTRAS MONEDAS» en el PDF y equivalencias en listado, detalle y diálogo de pago |
| **Plantillas de recordatorio según especialidad (Task 5.2)** | ✅ Hecho | `notification_templates` vinculada a `specialties` y etapa (`confirmation`, `reminder_48h`, `reminder_24h`, `reminder_day`) con plantillas sembradas desde `specialties.config.reminder_messages`; API `/api/v1/reminder-templates` (listado, guardado, vista previa renderizada y restauración de valores base) con lista blanca de variables logísticas que rechaza datos clínicos sensibles; gestor por especialidad en `/dashboard/settings` con vista previa en vivo |
| **Recordatorios automáticos de citas (Task 5.3)** | ✅ Hecho | Flujo automático 48h / 24h / día de cita: decide la etapa por ventana horaria (VET), respeta consentimiento WhatsApp y horario 08:00–20:00, resuelve plantilla por especialidad con variables solo logísticas, envía por WhatsApp y marca el flag solo ante envío exitoso; se ejecuta al iniciar y cada `APPOINTMENT_REMINDER_INTERVAL_MINUTES` (default 15) y dispone de `POST /api/v1/appointments/reminders/run` |
| **Consentimiento de WhatsApp en pacientes (Task 5.4)** | ✅ Hecho | `patients.consent_whatsapp` con trazabilidad en `patient_consents`, editable al alta/edición del paciente y visible en el detalle; respetado por el envío de WhatsApp y por los recordatorios automáticos |
| **Portal del paciente (Task 5.5)** | ✅ Hecho | Acceso en `/portal` con cédula V/E + fecha de nacimiento y token firmado de 30 min: consulta de citas próximas e historial, recetas y facturas con descarga PDF, montos en monedas configuradas y saldo pendiente, y gestión de consentimientos de WhatsApp/comunicaciones con auditoría; datos acotados estrictamente al paciente autenticado |
| **Trazabilidad de autorizaciones SENIAT** | ✅ Hecho | Consulta de `seniat_authorization_logs` por factura (`GET /invoices/:id/seniat-logs`) y global (`GET /admin/seniat-logs`, filtros por estado/factura/fecha, paginación y resumen de éxito) con detalle de XML enviado y respuesta (`GET /admin/seniat-logs/:id`); autorizaciones manuales también quedan registradas; pantalla `/dashboard/seniat-logs` e historial en el detalle de factura |
| **Envío al web service del SENIAT y autorización** | ✅ Hecho | `POST /api/v1/invoices/:id/send-seniat` genera, firma y transmite el XML (`SeniatHttpClient` o `MockSeniatClient` según `SENIAT_CLIENT_MODE`), guarda autorización/código de control en la factura y registra cada intento en `seniat_authorization_logs` (`accepted/rejected/error`) |
| **WhatsApp Business API (Task 5.1)** | ✅ Hecho | Configuración persistente en `whatsapp_config` (token cifrado AES-256-GCM, sin exposición por API) con modo `mock`/`live` y fallback a variables de entorno; cliente `WhatsAppCloudApiProvider` para Meta Graph API (`/{PHONE_NUMBER_ID}/messages`) con normalización E.164, plantillas aprobadas y parámetros posicionales; endpoints `/api/v1/whatsapp/config`, `/test`, `/templates/:name/send` y webhooks de verificación/entrega (`hub.challenge`, firma `X-Hub-Signature-256`) que actualizan `notification_logs`; envío de recetas por WhatsApp usando el proveedor configurado; gestor en `/dashboard/settings` |
| **Envío de correo / Notificaciones** | ✅ Hecho | Tabla `notification_templates` y `notification_logs`, envío de correo con MockEmailProvider, renderizado de plantillas con variables {{variable}} |
| **Administración del sistema** | ✅ Hecho | Gestión de usuarios, configuración del sistema, logs de auditoría (registrados automáticamente en login, registro, pacientes y facturas) y estadísticas administrativas |
| **Gestión de roles y permisos** | ✅ Hecho | Endpoints `/admin/roles` y `/admin/permissions` para CRUD de roles personalizados, asignación y revocación de permisos |
| **Pruebas unitarias y de integración** | ✅ Hecho | Jest con setup de base de datos de prueba, pruebas end-to-end del flujo completo (consultorio → usuario → paciente → cita → consulta → factura → SENIAT → notificación); Vitest para el adaptador del formulario de pacientes |

### Fase 2 — Personalización por especialidad (completada)

| Feature | Estado | Descripción |
|---------|--------|-------------|
| **Catálogo de especialidades** | ✅ Hecho | 8 especialidades sembradas (Medicina General, Pediatría, Ginecología, Cardiología, Nutrición, Psiquiatría, Dermatología, Oftalmología) con configuración JSONB: campos, signos vitales, CIE-10 frecuentes, arancel, recetas controladas y mensajes. Endpoints `GET /specialties`, `/specialties/code/:code` y `/specialties/:id` (alias `/clinic/specialties`) |
| **Plantillas BASE de consulta** | ✅ Hecho | 9 plantillas del sistema (2 para Medicina General, 1 por especialidad restante) con campos JSONB normalizados; solo lectura vía `GET /specialties/:id/base-templates` (alias `/clinic/specialties/:id/base-templates`) |
| **Plantillas personalizables del consultorio** | ✅ Hecho | CRUD `/clinic/consultation-templates` para derivar de una base, editar/ordenar/ocultar campos, activar una sola plantilla por consultorio y eliminar solo si no está en uso. El consultorio se resuelve por `clinic_config_id` del JWT. |
| **Formulario de consulta dinámico (frontend)** | ✅ Hecho | `/dashboard/consultations/new` carga plantillas del consultorio (activa por defecto), renderiza campos dinámicos (text/textarea/number/select/date/checkbox) según orden/visibilidad/obligatoriedad y guarda `clinic_consultation_template_id` + `custom_fields_values` junto a signos vitales y datos clínicos. |
| **Editor de plantillas y alta de especialidades** | ✅ Hecho | Configuración permite crear/editar especialidades, derivar plantillas base, reordenar/ocultar campos y definir recetas permitidas por especialidad. |
| **CIE-10 frecuentes y arancel por especialidad** | ✅ Hecho | Búsqueda CIE-10 en consulta, códigos frecuentes por especialidad y arancel sugerido (`default_fee`) aplicable al configurar el consultorio. |

### Fase 3 — Recetas digitales (en progreso)

| Feature | Estado | Descripción |
|---------|--------|-------------|
| **Catálogo de medicamentos** | ✅ Hecho | Tabla `medications` con DCN, marca, concentración, forma farmacéutica, registro sanitario MPPS y flag de controlado/esquema. 14 medicamentos sembrados (migración `012`); API `/api/v1/medications` con búsqueda, filtro de controlados, paginación, alta, edición y baja lógica (`DELETE` con auditoría). Pantalla de administración en Configuración. |
| **Recetas controladas** | ✅ Hecho | Numeración consecutiva anual por serie (`RX-E-AAAA-000001` / `RX-P-AAAA-000001`) asignada dentro de la transacción de emisión; el tipo controlado exige medicamentos controlados y la receta común los rechaza. Renovaciones hasta el máximo configurado vía `POST /api/v1/prescriptions/:id/renew`, con auditoría `RENEW`. |
| **Envío de receta (PDF + enlace seguro)** | ✅ Hecho | PDF de receta (`GET /api/v1/prescriptions/:id/pdf`) y enlace público firmado con expiración de 7 días (`GET /api/v1/prescriptions/:id/secure-pdf?token=...`). Envío por correo con enlace seguro (`POST /:id/send-email`, MockEmailProvider + `notification_logs`) y registro de envío por WhatsApp con validación de consentimiento/destinatario (`POST /:id/send-whatsapp`, queda en cola `pending` hasta integrar proveedor). Marca `sent_email`/`sent_whatsapp`. |
| **Historial de medicación por paciente** | ✅ Hecho | Endpoint `GET /api/v1/prescriptions/patient/:id/history` (paginado) que consolida medicamentos prescritos por paciente; visible en el detalle de paciente como “Historial de medicación”. |

---

## 🗺️ Roadmap y Features Pendientes

### Fase 1 — MVP Core (Semanas 1–12)

| Tarea | Feature | Estado |
|-------|---------|--------|
| 1.1 | CI básico y variables de entorno | ✅ Hecho |
| 1.2 | Ejecutar migraciones SQL en PostgreSQL | ✅ Hecho |
| 1.3 | Autenticación y modelo de roles personalizados | ✅ Hecho |
| 1.4 | Configuración del consultorio (clinic_config) | ✅ Hecho |
| 1.5 | CRUD de pacientes (backend + UI) | ✅ Hecho |
| 1.6 | Agenda de citas | ✅ Hecho |
| 1.7 | Consulta clínica básica | ✅ Hecho |
| 1.8 | Factura simple | ✅ Hecho |
| 1.9 | Envío de correo | ✅ Hecho |
| 1.10 | Administración del sistema | ✅ Hecho |
| 1.11 | Gestión de roles y permisos (`/admin/roles`, `/admin/permissions`) | ✅ Hecho |
| 1.12 | Pruebas unitarias y de integración | ✅ Hecho |

### Fase 2 — Personalización por especialidad (Semanas 13–18)

| Tarea | Feature | Estado |
|-------|---------|--------|
| 2.1 | Catálogo de especialidades | ✅ Hecho |
| 2.2 | Plantillas BASE de consulta | ✅ Hecho |
| 2.3 | Plantilla PERSONALIZABLE del consultorio | ✅ Hecho |
| 2.4 | Formulario de consulta dinámico (frontend) | ✅ Hecho |
| 2.5 | Editor de plantillas (agregar, quitar, reordenar campos) | ✅ Hecho |
| 2.6 | CIE-10 frecuentes por especialidad | ✅ Hecho |
| 2.7 | Arancel por defecto según especialidad | ✅ Hecho |
| 2.8 | Tipos de receta permitidos según especialidad | ✅ Hecho |
| 2.9 | Guardado de valores de campos personalizados en flujo real | ✅ Hecho |
| 2.10 | Endpoints de gestión de plantillas personalizadas | ✅ Hecho |

### Fase 3 — Recetas digitales (Semanas 19–22)

| Tarea | Feature | Estado |
|-------|---------|--------|
| 3.1 | Catálogo de medicamentos (DCN, registro MPPS) | ✅ Hecho |
| 3.2 | Tipos de receta (común, estupefaciente, psicotrópico) | ✅ Hecho |
| 3.3 | Emisión de receta con items | ✅ Hecho |
| 3.4 | Validación de alergias e interacciones | ✅ Hecho |
| 3.5 | Recetas controladas con numeración especial | ✅ Hecho |
| 3.6 | Envío de receta por correo y WhatsApp (PDF con enlace seguro) | ✅ Hecho |
| 3.7 | Historial de medicación por paciente | ✅ Hecho |

### Fase 4 — Facturación Electrónica SENIAT (Semanas 23–26)

| Tarea | Feature | Estado |
|-------|---------|--------|
| 4.1 | Serie de facturación del consultorio | ✅ Hecho |
| 4.2 | Generación de XML de factura venezolana | ✅ Hecho |
| 4.3 | Firma digital del XML | ✅ Hecho |
| 4.4 | Envío al web service del SENIAT | ✅ Hecho |
| 4.5 | Generación de PDF con código de control y QR | ✅ Hecho |
| 4.6 | Cálculo de IVA configurable y retención ISLR | ✅ Hecho |
| 4.7 | Registro de pagos (efectivo, transferencia, Pago Móvil, tarjeta, USD) | ✅ Hecho |
| 4.8 | Reportes de recaudación | ✅ Hecho |
| 4.9 | Trazabilidad de autorizaciones SENIAT | ✅ Hecho |

### Funcionalidad adicional — Servicios médicos e impuestos (2026-12-27)

| Tarea | Feature | Estado |
|-------|---------|--------|
| S.1 | Catálogo de servicios médicos por médico con indicador de IVA incluido | ✅ Hecho |
| S.2 | Entidades y CRUD de IVA e ISLR con vigencia por fechas | ✅ Hecho |
| S.3 | Selección de servicios en la factura y cálculo con IVA incluido | ✅ Hecho |

### Fase 5 — Recordatorios y portal paciente (Semanas 27–30)

| Tarea | Feature | Estado |
|-------|---------|--------|
| 5.1 | WhatsApp Business API configurado | ✅ Hecho |
| 5.2 | Plantillas de recordatorio según especialidad | ✅ Hecho |
| 5.3 | Flujo automático de recordatorios (48h, 24h, día de cita) | ✅ Hecho |
| 5.4 | Consentimiento de WhatsApp en pacientes | ✅ Hecho |
| 5.5 | Portal del paciente | ✅ Hecho |
| 5.6 | Log de entregas de notificaciones | ⏳ Pendiente |

### Fase 6 — Cumplimiento y seguridad (Semanas 31–34)

| Tarea | Feature | Estado |
|-------|---------|--------|
| 6.1 | Cifrado de datos sensibles (AES-256) | ⏳ Pendiente |
| 6.2 | Auditoría de accesos a historial clínico | ⏳ Pendiente |
| 6.3 | 2FA para médico titular y asistente | ⏳ Pendiente |
| 6.4 | Copias de seguridad cifradas diarias | ⏳ Pendiente |
| 6.5 | Revisión legal (jurista venezolano) | ⏳ Pendiente |
| 6.6 | Revisión tributaria (contador público) | ⏳ Pendiente |
| 6.7 | Pruebas de penetración básicas | ⏳ Pendiente |
| 6.8 | Despliegue en staging y validación final | ⏳ Pendiente |

---

## 🚀 Cómo Ejecutar el Proyecto

### 1. Levantar PostgreSQL

```bash
cd postgresql-medical
chmod 700 data
./start.sh start
./start.sh status
```

### 2. Ejecutar migraciones

```bash
cd ../backend
npm ci
npm run migrate:up
npm run migrate:status
```

### 3. Ejecutar el backend

```bash
cp .env.example .env
# Editar .env con valores reales
npm run dev
```

El servidor estará disponible en `http://localhost:3000`.

### 4. Desplegar todo el proyecto (recomendado)

Desde la raíz del proyecto, ejecuta:

```bash
# Copiar variables de entorno en cada carpeta
cp postgresql-medical/.env.example postgresql-medical/.env
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env

# Editar los archivos .env según tu entorno (opcional)

# Levantar todos los servicios
./start-all.sh start
```

Esto iniciará en orden:
1. **PostgreSQL** (puerto host 54322; internamente los contenedores usan 5432)
2. **Backend API** (puerto 3000)
3. **Frontend** (puerto 80)

Una vez iniciado, accede a:
- 📱 **Aplicación web:** `http://localhost`
- 🔌 **API Backend:** `http://localhost:3000`
- 🗄️ **Base de datos:** `localhost:54322`

**Credenciales de prueba:**
- Usuario: `admin@medical-vital.ve`
- Contraseña: `Test1234!`

**Comandos útiles:**
```bash
./start-all.sh status    # Ver estado de todos los servicios
./start-all.sh logs      # Ver logs en tiempo real
./start-all.sh stop      # Detener todos los servicios
./start-all.sh restart   # Reiniciar todo
./start-all.sh down      # Eliminar contenedores y redes
```

---

### 5. Despliegue individual (opcional)

Cada componente puede ejecutarse de forma independiente:

```bash
# PostgreSQL
cd postgresql-medical && ./start.sh start

# Backend
cd backend && ./start.sh start

# Frontend
cd frontend && ./start.sh start
```

---

### 6. Verificar

```bash
curl http://localhost/health
curl http://localhost:3000/health
```

---

### 7. Logs del frontend y permisos (ACLs)

El contenedor `frontend-medical` monta `frontend/nginx/logs/` en `/var/log/nginx`
y corre como UID `101` (`nginx`), distinto del usuario local. Para que **ambos**
puedan escribir en ese directorio sin `sudo` ni `chmod 777` se usan ACLs.
Detalle completo (diagnóstico, alternativas descartadas y limitaciones):
[`docs/operacion/permisos-logs-frontend.md`](docs/operacion/permisos-logs-frontend.md).

```bash
# Aplicar ACL de acceso y ACL por defecto (hereda en archivos nuevos)
cd frontend
setfacl -R -m u:$(id -u):rwx -m u:101:rwx nginx/logs
find nginx/logs -type d -exec setfacl -m d:u:$(id -u):rwx -m d:u:101:rwx {} +

# Verificar
getfacl -p nginx/logs
```

`frontend/start.sh start` ejecuta esto automáticamente antes de levantar el
contenedor. Si el sistema no tiene `setfacl`, instala `acl` (p. ej.
`sudo pacman -S acl` o `sudo apt install acl`); sin ACLs nginx no podrá
escribir en el bind-mount y el contenedor reiniciará en bucle.

Los logs también se pueden ver sin tocar el host:

```bash
docker logs -f frontend-medical
```

---

## 🔐 Variables de Entorno

Copiar `backend/.env.example` a `backend/.env` y ajustar:

| Variable | Descripción | Ejemplo |
|----------|-------------|---------|
| `DATABASE_URL` | Cadena de conexión PostgreSQL (desde el host) | `postgresql://user:pass@localhost:54322/medical_vital` |
| `JWT_ACCESS_SECRET` | Clave secreta para access tokens (mínimo 32 caracteres) | `cambiar_por_clave_aleatoria_larga` |
| `JWT_REFRESH_SECRET` | Clave secreta para refresh tokens | `cambiar_por_clave_aleatoria_larga` |
| `ENCRYPTION_KEY` | Clave de cifrado AES-256 (32 bytes hex) | `0123456789abcdef0123456789abcdef` |
| `SMTP_HOST` | Servidor de correo saliente | `smtp.sendgrid.net` |
| `WHATSAPP_ACCESS_TOKEN` | Token de WhatsApp Business API | `tu_token_de_meta` |
| `SENIAT_CLIENT_MODE` | Cliente SENIAT: `mock` (desarrollo) u `http` (web service real) | `mock` |
| `SENIAT_API_URL` | URL del web service del SENIAT (modo `http`) | `https://seniat.gob.ve/webservices/facturaElectronica` |
| `SENIAT_CERT_PATH` | Ruta al certificado digital para SENIAT | `/etc/certs/medical-system.pem` |
| `SENIAT_KEY_PATH` | Ruta a la clave privada del certificado SENIAT | `/etc/certs/medical-system.key` |
| `SENIAT_VERIFY_URL` | URL pública opcional codificada en el QR de verificación del PDF | (vacío: payload `SENIAT-FE` embebido) |

> **⚠️ Seguridad:** Nunca commitear el archivo `.env` con valores reales. Está excluido por `.gitignore`.

---

## 🛠️ Tecnologías

| Capa | Tecnología | Versión |
|------|------------|---------|
| Capa | Tecnología | Versión |
|------|------------|---------|
| Backend | Node.js | 20+ |
| Framework Backend | Express | 4.18+ |
| Frontend | React | 18+ |
| Framework Frontend | Vite | 5+ |
| Lenguaje | TypeScript | 5.3+ |
| Base de datos | PostgreSQL | 16 |
| Autenticación | JWT + bcryptjs | — |
| Validación | Zod | 3.22+ |
| Estilos | Tailwind CSS | 3.4+ |
| Iconos | Lucide React | — |
| CI/CD | GitHub Actions | — |
| Contenedor | Docker + Docker Compose | — |
| Zona horaria | America/Caracas (UTC-4) | — |
| Monedas soportadas | VES, USD, COP | — |
| Impuesto | IVA configurable (porcentaje) | — |

---

## 🧪 Metodología de Desarrollo

El proyecto se desarrolla aplicando estrictamente **TDD (Test-Driven Development)** y los principios **SOLID**.

### TDD — Test-Driven Development (Rojo-Verde-Refactor)

Se sigue el ciclo obligatorio para cada feature:

1. **RED** — Escribir una prueba que falle (ver que falla por la razón correcta)
2. **GREEN** — Escribir el código mínimo para que la prueba pase
3. **REFACTOR** — Limpiar el código manteniendo las pruebas verdes

Regla de oro: **NO se escribe código de producción sin una prueba fallante previa.**

```bash
# Ejemplo de ciclo
npm test          # RED: la prueba falla
# escribir código mínimo
npm test          # GREEN: la prueba pasa
# refactorizar
npm test          # Verificar que sigue pasando
```

### SOLID — Cinco principios de diseño orientado a objetos

| Principio | Descripción | Aplicación en el proyecto |
|-----------|-------------|---------------------------|
| **S** — Single Responsibility | Cada clase tiene una sola responsabilidad | Controladores manejan HTTP, servicios manejan lógica de negocio, repositorios manejan acceso a datos |
| **O** — Open/Closed | Abiertos para extensión, cerrados para modificación | Se pueden agregar nuevos tipos de validación sin modificar código existente |
| **L** — Liskov Substitution | Las implementaciones deben ser sustituibles por sus interfaces | Cualquier implementación de `IClinicConfigRepository` puede sustituir a otra sin romper el sistema |
| **I** — Interface Segregation | Interfaces específicas, no generales | Interfaces separadas por dominio (`IPatientRepository`, `IInvoiceRepository`, etc.) |
| **D** — Dependency Inversion | Depender de abstracciones, no de concretas | Los servicios dependen de interfaces de repositorio, no de implementaciones concretas de PostgreSQL |

### Estructura de capas

```
┌─────────────────┐
│   Controllers   │  Capa de presentación (HTTP, validación de entrada)
├─────────────────┤
│    Services     │  Capa de lógica de negocio (reglas, orquestación)
├─────────────────┤
│ Repositories    │  Capa de acceso a datos (SQL, mapeo a entidades)
├─────────────────┤
│   Entities      │  Dominio del negocio (modelos de datos)
└─────────────────┘
```

Dependencias fluyen de arriba a abajo (Controlador → Servicio → Repositorio → DB), nunca al revés.

---

## 📄 Documentación Técnica

| Documento | Ruta | Descripción |
|-----------|------|-------------|
| Guía para Agentes IA | `AGENTS.md` | Cambio de nombre (`Medical-Vital` → `Medical-System`), convenciones Docker y reglas para asistentes |
| Plan de Implementación | `docs/superpowers/plans/2026-12-09-medical-vital-implementation-plan.md` | Hoja de ruta por fases, tareas, entregables y criterios de aceptación |
| Diseño Técnico | `docs/superpowers/specs/2026-12-09-medical-vital-design.md` | Arquitectura, modelo de datos, API REST, integraciones SENIAT y WhatsApp, seguridad |
| Ledger de Progreso | `progress.md` | Registro compartido de avance entre asistentes (`Task X.Y: complete/pending`) y rulings |
| Permisos de logs del frontend | `docs/operacion/permisos-logs-frontend.md` | ACLs para que el usuario local (UID 1000) y nginx (UID 101) escriban en `frontend/nginx/logs/` |
| Esquema SQL | `backend/migrations/001_initial_schema.sql` | Migración inicial con todas las tablas, índices y comentarios |

---

## 📌 Cómo Agregar Nuevos Features

Cuando se implemente un nuevo feature:

1. **Crear la rama:** `git checkout -b feat/nombre-del-feature`
2. **Desarrollar el código** en los módulos correspondientes bajo `backend/src/modules/` (con TDD y SOLID)
3. **Agregar migraciones SQL** en `backend/migrations/` si hay cambios de base de datos
4. **Actualizar seguimiento:** marcar la tarea en `progress.md` (`Task X.Y: complete`) y actualizar `README.md` en "Features Implementados" y "Roadmap"
5. **Hacer commit:** `git commit -m "feat: descripción del feature"`
6. **Hacer push:** `git push origin rama-del-feature`
7. **Abrir Pull Request** para revisión y merge a `master`

---

## 📄 Licencia

Privado — Consultorio Médico Especializado (Venezuela)

---

*Última actualización: 12 de diciembre de 2026*