# Plan de Implementación — Consultorio Médico Especializado para Venezuela

> **Nota (2026-12-12):** La aplicación cambió su nombre de **Medical-Vital** a **Medical-System** (ver `AGENTS.md`). Este documento conserva su ruta histórica.

**Fecha:** 9 de diciembre de 2026  
**Versión:** 1.1 (enfoque Consultorio Especializado)  
**Estado:** Borrador para revisión  
**Autor:** Asistente de OpenCode  
**Ubicación:** `docs/superpowers/plans/2026-12-09-medical-vital-implementation-plan.md`

---

## 1. Resumen Ejecutivo

Este documento define la planificación completa para desarrollar una aplicación web de gestión médica dirigida a **consultorios especializados individuales** en Venezuela. A diferencia de una clínica multi-profesional, aquí el enfoque es un **único médico especialista** que configura su especialidad al iniciar y, en base a ella, el sistema carga automáticamente:

- Plantillas de consulta específicas de su especialidad
- Aranceles de referencia en moneda configurable (VES, USD o COP)
- Tipos de receta disponibles (común, estupefaciente, psicotrópico según corresponda)
- Códigos CIE-10 relevantes para su área
- Formularios de examen físico y signos vitales pertinentes

La plataforma cubre pacientes, citas, consultas clínicas, recetas digitales, facturación electrónica SENIAT y recordatorios por WhatsApp Business.

---

## 2. Alcance y Objetivos

### 2.1 Objetivos del producto

| Objetivo | Descripción |
|----------|-------------|
| Gestión de consultorio individual | Un solo médico gestiona su agenda, pacientes, consultas, recetas y facturas en un mismo lugar. |
| Especialidad configurable | El médico elige su especialidad (ej. Cardiología, Pediatría, Ginecología) y el sistema adapta formularios, aranceles y recetas automáticamente. |
| Recetas digitales venezolanas | Emitir recetas con DCN, control de alergias, renovaciones y envío por correo/WhatsApp. |
| Facturación SENIAT | Factura electrónica con RIF, IVA configurable, retención ISLR, código de control y QR de verificación. |
| Recordatorios automáticos | WhatsApp Business, correo y SMS para reducir inasistencias. |
| Protección de datos | Cumplimiento Ley de Protección de Datos Personales de Venezuela. |

### 2.2 Alcance funcional (in-scope)

- **Configuración del consultorio:** nombre, RIF, dirección, especialidad, arancel por consulta en moneda configurable (VES/USD/COP), registro MPPS, licencia del Colegio de Médicos.
- **Administración del sistema:** gestión de usuarios, configuración global (SENIAT, tasas de cambio, IVA por defecto), reportes globales, auditoría completa.
- **Gestión de pacientes:** cédula V/E, nombre, teléfono, whatsapp, correo, dirección, seguro IVSS, alergias, condiciones crónicas, consentimientos.
- **Agenda de citas:** zona horaria UTC-4, tipos de cita (primera vez, control, postoperatorio, teleconsulta), estados, lista de espera.
- **Consulta clínica personalizada:** plantilla base según especialidad que el médico puede personalizar (agregar, quitar, reordenar campos); diagnóstico CIE-10, tratamiento, reposo.
- **Recetas médicas digitales:** según especialidad (común o controlada), items con dosis, vía, frecuencia, duración, renovaciones, validación de alergias.
- **Facturación electrónica:** ítems (consulta, procedimientos), subtotal, IVA según tasa configurada, retención ISLR, total en moneda configurable (VES/USD/COP), métodos de pago (efectivo, transferencia, Pago Móvil, tarjeta, efectivo USD).
- **Envío de documentos:** recetas y facturas por correo electrónico y WhatsApp.
- **Recordatorios:** plantillas WhatsApp Business (48h, 24h antes, confirmación).
- **Portal del paciente:** ver citas próximas, descargar recetas y facturas.
- **Auditoría:** logs de acceso a historial clínico.

### 2.3 Alcance no funcional (out-of-scope para v1)

- Gestión de múltiples médicos en una misma clínica (es un consultorio individual; si se necesita más adelante, es una nueva versión).
- Integración directa con sistemas públicos IVSS/MPPS (solo campo manual de número IVSS).
- Telemedicina con videollamada integrada.
- Inventario de farmacia.
- App móvil nativa (web responsive).
- Firma biométrica avanzada.

---

## 3. Usuarios y Roles Personalizables

El sistema no tiene roles hardcodeados. Utiliza un modelo de **roles y permisos dinámicos** donde el administrador puede crear, editar y eliminar roles, asignándoles permisos granulares sobre cada recurso del sistema.

### Roles por defecto (sistema)

| Rol | Descripción | Es de sistema | Permisos típicos |
|-----|-------------|---------------|------------------|
| **Administrador** | Configuración general, gestión de usuarios, reportes globales | Sí | Acceso total a todos los recursos |
| **Médico Titular** | Dueño del consultorio, gestiona su agenda, pacientes, consultas, recetas, facturas | Sí | Acceso total a su consultorio configurado |
| **Asistente / Secretario** | Apoya en agenda, registro de pacientes y facturación | Sí | Lectura y escritura en citas, pacientes, facturas |
| **Paciente** | Usuario del portal web | Sí | Lectura de sus propias citas, recetas y facturas |

### Modelo de permisos granulares

Cada permiso se define como combinación de **recurso + acción**:

| Recurso | Acciones posibles |
|---------|-------------------|
| `users` | read, write, delete, assign_role |
| `patients` | read, write, delete, export |
| `appointments` | read, write, delete, confirm, cancel |
| `consultations` | read, write, delete, sign |
| `prescriptions` | read, write, delete, send_email, send_whatsapp |
| `invoices` | read, write, delete, send_seniat, annul, export |
| `clinic_config` | read, write |
| `reports` | read, export |
| `audit_logs` | read |
| `roles` | read, write, delete |
| `permissions` | read, write |

### Ejemplo de rol personalizado

El administrador podría crear un rol "Médico Junior" con permisos limitados:
- `patients:read`, `patients:write`
- `appointments:read`, `appointments:write`
- `consultations:read`, `consultations:write`
- `prescriptions:read` (sin poder enviar por email/WhatsApp)
- Sin acceso a `invoices`, `clinic_config`, ni `audit_logs`

> **Nota:** El médico titular configura su especialidad una sola vez al crear el consultorio. Esa elección determina toda la personalización clínica del sistema.

---

## 4. Personalización por Especialidad (enfoque central)

Cuando el médico configura su especialidad, el sistema activa automáticamente:

| Componente | Personalización según especialidad |
|------------|-----------------------------------|
| **Plantilla de consulta** | Campos de examen físico y antecedentes relevantes según especialidad. El médico puede **personalizar**: agregar, quitar, reordenar y modificar campos en su propia plantilla basada en la base del sistema |
| **Signos vitales** | Qué signos vitales se muestran por defecto (ej. Cardiología: presión arterial y pulso; Pediatría: peso, talla, perímetro cefálico) |
| **Diagnósticos CIE-10** | Subconjunto de códigos CIE-10 frecuentes de esa especialidad preseleccionados |
| **Arancel** | Precio sugerido de consulta en moneda configurable (editable por el médico) |
| **Tipos de receta** | Si la especialidad puede recetar estupefacientes/psicotrópicos (ej. Psiquiatría: sí; Nutrición: no) |
| **Medicamentos sugeridos** | Catálogo de fármacos comunes de esa especialidad con DCN |
| **Recordatorios** | Mensajes personalizados (ej. Cardiología: "traiga sus electrocardiogramas"; Pediatría: "carnet de vacunación") |

---

## 4. Stack Tecnológico Recomendado

| Capa | Tecnología | Justificación |
|------|------------|---------------|
| Frontend | React 18+ + TypeScript + Tailwind CSS | Diseño responsivo, accesible, fácil de mantener para un solo consultorio |
| Backend | Node.js (NestJS) o Python (FastAPI) | API REST rápida, criptografía, manejo de JSON |
| Base de datos | PostgreSQL 15+ con `pgcrypto` | Datos relacionales, JSONB para plantillas dinámicas por especialidad |
| Autenticación | OAuth2 / OIDC con JWT | Roles y control de acceso |
| Cifrado | AES-256 en reposo, TLS 1.3 en tránsito | Cumplimiento Ley de Protección de Datos |
| Correo | SendGrid, Mailgun o Amazon SES | Envío transaccional |
| WhatsApp | WhatsApp Business API (Meta o proveedor autorizado) | Plantillas pre-aprobadas, webhooks |
| Pagos (registro) | Pago Móvil, transferencias, tarjeta, efectivo | Registro de pagos en VES, USD y COP |
| Tipo de cambio | API del BCV | Conversión entre VES, USD y COP |
| Firma digital | Certificado digital venezolano (e-token) | Firma de XML del SENIAT |
| Despliegue | Docker + Nginx | Servidor en Latinoamérica o nube regional |

---

## 5. Modelo de Datos (Resumen)

Tablas principales (adaptadas a consultorio individual):

- **`clinic_config`** — Configuración única del consultorio: nombre, RIF, dirección, especialidad, arancel, moneda, tasa de IVA, registro MPPS, licencia, datos de contacto.
- **`roles`** — Roles del sistema y personalizados (administrador, medico_titular, asistente, patient, o roles creados por el admin).
- **`permissions`** — Permisos granulares por recurso y acción (users:read, appointments:write, invoices:send_seniat, etc.).
- **`role_permissions`** — Asociación muchos-a-muchos entre roles y permisos.
- **`users`** — Usuarios del sistema (cedula, rol asignado vía role_id, whatsapp, email, clinic_config).
- **`specialties`** — Catálogo de especialidades con configuración asociada (plantillas, CIE-10 frecuentes, tipos de receta permitidos).
- **`patients`** — Pacientes (cédula V/E, datos, consentimientos).
- **`appointments`** — Citas (fecha UTC-4, estado, tipo, recordatorios).
- **`consultations`** — Historia clínica con plantilla personalizable por el médico (campos dinámicos JSONB según plantilla activa del consultorio)
- **`prescriptions`** — Recetas (tipo común/controlado, número, renovaciones).
- **`invoices`** — Facturas SENIAT (RIF, IVA según tasa configurada, retención ISLR, total en moneda configurable, estado, PDF, QR).
- **`notification_templates` / `notification_logs`** — WhatsApp y correo.
- **`audit_logs`** — Acceso a datos clínicos.

**Moneda:** VES, USD o COP (configurable). **Zona horaria:** America/Caracas (UTC-4). **IVA:** Tasa configurable por consultorio.

---

## 6. Arquitectura de Integraciones

### 6.1 Facturación Electrónica SENIAT

Mismo flujo que antes, pero adaptado a un solo RIF de emisor (el consultorio):

1. Borrador de factura vinculada a cita y consulta.
2. Validación de RIF/cédula del paciente y datos del consultorio (configurado en `clinic_config`).
3. Correlativo desde `invoice_series` (una serie por consultorio).
4. Generación y firma digital del XML con certificado del consultorio.
5. Envío al SENIAT, recepción de autorización y código de control.
6. PDF con código de control y QR.
7. Envío al paciente (correo + WhatsApp).

### 6.2 WhatsApp Business para Recordatorios

Flujo idéntico pero con plantillas personalizadas según la especialidad del consultorio:

- Confirmación de cita
- Recordatorio 48h y 24h (mensaje adaptado a la especialidad)
- Aviso de receta/factura disponible (enlace seguro al portal del paciente)

---

## 7. Cumplimiento Normativo Venezolano

| Área | Requisito | Acción en la app |
|------|-----------|------------------|
| Protección de datos | Ley de Protección de Datos Personales | Consentimiento explícito, cifrado, auditoría |
| Identificación | Cédula V/E, RIF | Validación de formato |
| Facturación | SENIAT / ISLR / IVA | RIF, IVA configurable, retención ISLR, código de control, conservación de documentos |
| Recetas | MPPS / ONA / CONACUID | DCN, registro sanitario, control de estupefacientes según especialidad |
| Zona horaria | UTC-4 (VET) | Todas las fechas en America/Caracas |
| Moneda | VES, USD o COP (configurable) | Cálculos en moneda seleccionada, tipo de cambio BCV opcional |

> **Advertencia:** Validar con jurista venezolano y contador público antes de producción.

---

## 8. Estructura de Directorios

```
medical-system/
├── docs/
│   ├── specs/
│   │   └── 2026-12-09-medical-vital-design.md
│   └── plans/
│       └── 2026-12-09-medical-vital-implementation-plan.md
├── backend/
│   ├── src/
│   │   ├── config/           # clinic_config, especialidad activa
│   │   ├── modules/
│   │   │   ├── auth/
│   │   │   ├── clinic/       # Configuración del consultorio (especialidad, RIF, arancel)
│   │   │   ├── patients/
│   │   │   ├── specialties/  # Catálogo y personalización por especialidad
│   │   │   ├── appointments/
│   │   │   ├── consultations/# Plantillas dinámicas por especialidad
│   │   │   ├── prescriptions/# Recetas según especialidad
│   │   │   ├── invoices/     # Facturación SENIAT
│   │   │   ├── seniat/       # Integración SENIAT
│   │   │   ├── notifications/# WhatsApp + correo
│   │   │   └── audit/
│   │   ├── migrations/
│   │   └── main.ts
│   ├── tests/
│   ├── dockerfile
│   └── package.json
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   ├── pages/
│   │   │   ├── dashboard/          # Panel del médico
│   │   │   ├── clinic-config/      # Configuración inicial del consultorio (una vez)
│   │   │   ├── appointments/
│   │   │   ├── patients/
│   │   │   ├── consultations/      # Formulario dinámico por especialidad
│   │   │   ├── prescriptions/
│   │   │   ├── invoices/
│   │   │   └── portal/             # Portal del paciente
│   │   ├── hooks/
│   │   ├── services/
│   │   └── types/
│   ├── public/
│   └── package.json
├── infra/
│   └── docker-compose.yml
├── .env.example
├── AGENTS.md
├── CLAUDE.md
└── README.md
```

---

## 9. Roadmap por Fases (Consultorio Especializado)

| Fase | Duración | Enfoque | Entregable clave |
|------|----------|---------|------------------|
| **Fase 1 — MVP Core** | 8–12 semanas | Configuración del consultorio (especialidad, RIF, arancel), pacientes, agenda básica, consulta básica, factura simple, correo | Consultorio funcional para 1 especialidad |
| **Fase 2 — Personalización por especialidad** | 4–6 semanas | Plantillas dinámicas, CIE-10 por especialidad, tipos de receta permitidos, aranceles en moneda configurable | Consultorio completamente personalizado según la especialidad elegida |
| **Fase 3 — Recetas digitales** | 3–4 semanas | E-prescribing, control de alergias, envío por correo/WhatsApp, recetas controladas si aplica | Recetas emitidas y enviadas |
| **Fase 4 — Facturación SENIAT** | 3–4 semanas | Factura electrónica, IVA configurable, retención ISLR, PDF con QR, reportes tributarios | Facturas autorizadas por SENIAT |
| **Fase 5 — Recordatorios y portal paciente** | 3–4 semanas | WhatsApp Business, recordatorios 48h/24h, portal de citas e historial | Reducción de inasistencias |
| **Fase 6 — Cumplimiento y seguridad** | 4–6 semanas | Cifrado, auditoría, copias de seguridad, revisión legal, pentest | Listo para producción |

**Total estimado:** 26–30 semanas (≈ 6–7 meses).

---

## 10. Plan de Tareas Detallado (por fase)

### Fase 1 — MVP Core (Semanas 1–12)

**Objetivo:** Consultorio funcional mínimo con una especialidad seleccionada.

| Tarea | Descripción | Entregable | Criterios de aceptación |
|-------|-------------|------------|-------------------------|
| 1.1 | Configurar repositorio, CI básico, variables de entorno | Repo con estructura base | `npm install` y `docker-compose up` funcionan |
| 1.2 | Crear base de datos y migraciones iniciales | Archivos SQL de migración | Se ejecutan en PostgreSQL limpio sin errores |
| 1.3 | Implementar autenticación y modelo de roles personalizados (roles, permissions, role_permissions, users.role_id) | Endpoints de login, registro, tablas de roles y permisos | Solo usuarios autenticados acceden; roles y permisos dinámicos |
| 1.4 | Configuración del consultorio (clinic_config): nombre, RIF, dirección, especialidad, arancel, moneda del arancel (VES/USD/COP), tasa de IVA configurable, MPPS, licencia | Formulario + endpoint | Se guarda especialidad seleccionada; arancel en moneda elegida; tasa de IVA configurable (no hardcodeada) |
| 1.5 | CRUD de pacientes (cédula V/E, whatsapp, IVSS, consentimientos) | Endpoints + pruebas | Validación de cédula única, consentimiento de datos requerido |
| 1.6 | Agenda de citas (crear, editar, cancelar, listar por fecha) | Endpoints + pruebas | Zona horaria UTC-4, estados de cita, no solapamiento |
| 1.7 | Consulta básica (motivo, diagnóstico CIE-10, tratamiento, signos vitales) | Endpoints + pruebas | Diagnóstico con código CIE-10 válido |
| 1.8 | Factura simple (borrador, cálculo subtotal/IVA/total según tasa configurada y moneda, PDF básico) | Endpoints + prueba de generación | Cálculos correctos en moneda configurada (VES/USD/COP) con IVA según tasa de clinic_config, PDF descargable |
| 1.9 | Envío de correo (confirmación de cita, factura) | Servicio de correo integrado | Correos se envían y registran |
| 1.10 | Administración del sistema: gestión de usuarios, configuración global, auditoría | Endpoints de admin | Solo rol administrador puede acceder |
| 1.11 | Gestión de roles y permisos: CRUD de roles, asignación y revocación de permisos | Endpoints de /admin/roles y /admin/permissions | Solo rol administrador puede gestionar roles y permisos |
| 1.12 | Pruebas unitarias y de integración del core | Suite de pruebas | Cobertura ≥ 80% en módulos críticos |

### Fase 2 — Personalización por Especialidad (Semanas 13–18)

| Tarea | Descripción | Entregable |
|-------|-------------|------------|
| 2.1 | Catálogo de especialidades con configuración asociada | Tabla `specialties` poblada (Medicina General, Pediatría, Ginecología, Cardiología, Nutrición, etc.) |
| 2.2 | Plantillas BASE de consulta por especialidad (sistema) | Tabla `specialty_templates` con campos base por especialidad |
| 2.3 | Plantilla PERSONALIZABLE del consultorio (clinic_consultation_templates) | Tabla para que el médico cree su propia plantilla basada en la base del sistema |
| 2.4 | Formulario de consulta adaptado automáticamente en frontend | Formulario React que renderiza campos dinámicos según plantilla activa del consultorio |
| 2.5 | Editor de plantillas personalizadas (agregar, quitar, reordenar campos) | UI para que el médico personalice su plantilla de consulta |
| 2.6 | CIE-10 frecuentes por especialidad | Subconjunto de códigos relevantes preseleccionados |
| 2.7 | Arancel por defecto según especialidad (editable) | Campo `consultation_fee` en `clinic_config` |
| 2.8 | Tipos de receta permitidos según especialidad | Si permite estupefacientes/psicotrópicos |
| 2.9 | Guardado de valores de campos personalizados en consulta | Campo `custom_fields_values` en `consultations` |
| 2.10 | Endpoints de gestión de plantillas personalizadas | CRUD de `clinic_consultation_templates` |

### Fase 3 — Recetas Digitales (Semanas 19–22)

| Tarea | Descripción | Entregable |
|-------|-------------|------------|
| 3.1 | Catálogo de medicamentos (DCN, registro MPPS, controlado) | Tabla `medications` |
| 3.2 | Tipos de receta (común, estupefaciente, psicotrópico) | Tabla `prescription_types` |
| 3.3 | Emisión de receta con items, dosis, vía, frecuencia, duración | Endpoints de recetas |
| 3.4 | Validación de alergias e interacciones básicas | Alertas automáticas al prescribir |
| 3.5 | Recetas controladas con numeración especial | `prescription_number` controlado, límite de renovaciones |
| 3.6 | Envío de receta por correo y WhatsApp (PDF con enlace seguro) | Integración con notificaciones |
| 3.7 | Historial de medicación por paciente | Endpoint de historial |

### Fase 4 — Facturación Electrónica SENIAT (Semanas 23–26)

| Tarea | Descripción | Entregable |
|-------|-------------|------------|
| 4.1 | Serie de facturación del consultorio | Tabla `invoice_series` |
| 4.2 | Generación de XML de factura venezolana | Servicio de construcción XML |
| 4.3 | Firma digital del XML con certificado del consultorio | Módulo de criptografía |
| 4.4 | Envío al web service del SENIAT y recepción de autorización | Cliente del SENIAT |
| 4.5 | Generación de PDF con código de control y QR | Servicio de documentos |
| 4.6 | Cálculo de IVA según tasa configurada y retención ISLR | Líneas de impuestos |
| 4.7 | Registro de pagos (efectivo, transferencia, Pago Móvil, tarjeta, USD) | Tabla `payments` |
| 4.8 | Reportes de recaudación por mes/especialidad | Endpoints de reportes |
| 4.9 | Trazabilidad de autorizaciones SENIAT | Tabla `seniat_authorization_logs` |

### Fase 5 — Recordatorios y Portal Paciente (Semanas 27–30)

| Tarea | Descripción | Entregable |
|-------|-------------|------------|
| 5.1 | WhatsApp Business API configurado | Integración con Meta o proveedor |
| 5.2 | Plantillas de recordatorio según especialidad | Tabla `notification_templates` |
| 5.3 | Flujo automático de recordatorios (J-48h, J-24h, día de cita) | Workers programados |
| 5.4 | Consentimiento de WhatsApp en pacientes | Campo `consent_whatsapp` |
| 5.5 | Portal del paciente (citas, recetas, facturas) | Páginas React del portal |
| 5.6 | Log de entregas de notificaciones | Tabla `notification_logs` |

### Fase 6 — Cumplimiento y Seguridad (Semanas 31–34)

| Tarea | Descripción | Entregable |
|-------|-------------|------------|
| 6.1 | Cifrado de datos sensibles (cedula, rif, historial) | AES-256 en reposo |
| 6.2 | Auditoría de accesos a historial clínico | Tabla `audit_logs` activa |
| 6.3 | 2FA para médico titular y asistente | Módulo de 2FA |
| 6.4 | Copias de seguridad cifradas diarias | Script de backup + restauración |
| 6.5 | Revisión legal (jurista venezolano) | Informe de cumplimiento Ley de Datos Personales |
| 6.6 | Revisión tributaria (contador público) | Informe de cumplimiento SENIAT |
| 6.7 | Pruebas de penetración básicas | Informe de vulnerabilidades corregidas |
| 6.8 | Despliegue en staging y validación final | Entorno pre-producción |

---

## 11. Criterios de Definición de Terminado (DoD)

Una tarea se considera completa solo cuando:

1. Tiene prueba automatizada que falló primero (RED) y luego pasó (GREEN) — **TDD obligatorio**.
2. Se ejecutó la suite completa y todas pasaron.
3. El código fue revisado (auto-revisión o revisor externo).
4. Se registró en el ledger con `Task N: complete`.
5. Cualquier desviación del plan tiene un `Ruling:` documentado.
6. No se dejaron `TODO`, `FIXME` ni código comentado sin justificación.

---

## 12. Métricas de Éxito

| Métrica | Objetivo v1 | Cómo se mide |
|---------|-------------|--------------|
| Tasa de ocupación de agenda | ≥ 70% | Citas realizadas / cupos disponibles |
| Tasa de inasistencia (no-show) | ≤ 15% | Citas no asistidas / citas programadas |
| Tiempo de emisión de factura post-consulta | < 5 minutos | Diferencia entre fin de consulta y factura autorizada |
| Recetas digitales vs. en papel | 100% digitales | Recetas emitidas por el sistema / total |
| Tasa de apertura de recordatorios WhatsApp | ≥ 60% | Mensajes leídos / entregados |
| Consentimiento de datos capturado | 100% de pacientes nuevos | `consent_data_processing = true` |

---

## 13. Riesgos y Mitigaciones

| Riesgo | Probabilidad | Impacto | Mitigación |
|--------|--------------|---------|------------|
| Cambios en resoluciones SENIAT | Media | Alto | Capa de integración desacoplada; contacto con contador |
| Rechazo de plantillas WhatsApp por Meta | Media | Medio | Correo como respaldo; plantillas alternativas |
| Volatilidad del Bolívar y tipo de cambio | Alta | Medio | Almacenar tipo de cambio BCV del día; permitir USD |
| Fuga de datos de salud | Baja | Crítico | Cifrado, auditoría, 2FA, mínimo privilegio |
| Baja adopción por el médico | Media | Medio | Diseño sencillo, capacitación, piloto |
| Certificado digital vencido | Media | Alto | Alerta 30 días antes; renovación programada |

---

## 14. Próximos Pasos Inmediatos

1. **Revisar y aprobar este plan** con el patrocinador.
2. **Definir la especialidad del consultorio** (ej. Cardiología, Pediatría, Ginecología).
3. **Validar normativa** con jurista venezolano y contador público (SENIAT).
4. **Crear el repositorio** y configurar la estructura de directorios.
5. **Ejecutar la Fase 1 (MVP Core):** configuración del consultorio, migraciones, autenticación, pacientes, agenda básica.
6. **Instalar `modern-web-guidance`** (ya hecho) para referencia obligatoria en frontend.

---

## 15. Apéndice: Convenciones de Trabajo

- **Control de versiones:** Git con ramas por característica, commits convencionales.
- **TDD:** Escribir prueba antes que código de producción.
- **Ledger de progreso:** Archivo `progress.md` con líneas `Task N: complete`.
- **Rulings:** Cualquier desviación del plan se registra como `Ruling: <qué> — <por qué> — <costo si está mal>`.
- **Verificación antes de completar:** No afirmar que algo funciona sin ejecutar el comando de verificación.

---

*Fin del plan (enfoque Consultorio Especializado). Debe ser revisado y aprobado antes de iniciar codificación de producción.*