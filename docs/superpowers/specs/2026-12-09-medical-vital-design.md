# Diseño Técnico — Consultorio Médico Especializado para Venezuela

> **Nota (2026-12-12):** La aplicación cambió su nombre de **Medical-Vital** a **Medical-System** (ver `AGENTS.md`). Este documento conserva su ruta y título histórico.

**Fecha:** 9 de diciembre de 2026  
**Versión:** 1.1 (enfoque Consultorio Especializado)  
**Estado:** Para aprobación  
**Autor:** Asistente de OpenCode  
**Ubicación:** `docs/superpowers/specs/2026-12-09-medical-vital-design.md`  
**Plan asociado:** `docs/superpowers/plans/2026-12-09-medical-vital-implementation-plan.md`

---

## 1. Intent y Por Qué

**Intent:** Construir una aplicación web de gestión médica para un **consultorio especializado individual** en Venezuela. Un solo médico especialista configura su especialidad al iniciar y, en base a ella, el sistema carga automáticamente toda la personalización clínica: plantillas de consulta, signos vitales relevantes, códigos CIE-10 frecuentes, tipos de receta permitidos, arancel de referencia y mensajes de recordatorio adaptados.

**Por qué Venezuela:** El sistema debe adaptarse a identificaciones locales (cédula V/E, RIF, IVSS), normativa tributaria (SENIAT, IVA configurable, retención ISLR), monedas múltiples (Bolívar Digital VES, Dólar USD, Peso Colombiano COP), zona horaria (UTC-4) y canales de comunicación predominantes (WhatsApp, correo, SMS).

---

## 2. Alcance

### 2.1 In-scope (v1)

- **Configuración del consultorio (una vez):** nombre, RIF, dirección, especialidad, arancel por consulta, moneda del arancel (VES, USD o COP), tasa de IVA configurable, registro MPPS, licencia del Colegio de Médicos, datos de contacto.
- **Administración del sistema:** gestión de usuarios, configuración global (SENIAT, tasas de cambio, IVA por defecto), reportes globales, auditoría completa.
- **Usuarios y roles:** médico titular (dueño del consultorio), asistente/secretario, paciente.
- **Pacientes:** registro con cédula venezolana, datos de contacto, seguro IVSS, consentimientos de datos, alergias, condiciones crónicas.
- **Agenda de citas:** zona horaria America/Caracas, estados, tipos de cita (primera vez, control, postoperatorio, teleconsulta), lista de espera.
- **Consulta clínica personalizada:** plantilla base según especialidad que el médico puede personalizar (agregar, quitar, reordenar campos); antecedentes, examen físico relevante, diagnóstico CIE-10, tratamiento, reposo médico, signos vitales.
- **Recetas digitales:** común, estupefacientes, psicotrópicos (según lo que permita la especialidad); items, dosis, vía, frecuencia, duración, renovaciones; envío por correo y WhatsApp.
- **Facturación electrónica SENIAT:** XML firmado, autorización, código de control, PDF con QR, IVA configurable (tasa definida en configuración del consultorio), retención ISLR, total en la moneda configurada (VES, USD o COP).
- **Recordatorios:** WhatsApp Business (plantillas aprobadas, personalizadas por especialidad), correo, SMS; 48h y 24h antes.
- **Portal del paciente:** citas próximas, historial de recetas, descarga de facturas.
- **Auditoría:** logs de acceso a datos clínicos.

### 2.2 Out-of-scope (v1)

- Gestión de múltiples médicos en una misma clínica (es un consultorio individual).
- Integración directa con sistemas públicos del IVSS/MPPS (solo campo manual).
- Videollamada de telemedicina integrada.
- Inventario de farmacia.
- App móvil nativa (web responsive/PWA opcional).
- Firma biométrica avanzada.

---

## 3. Arquitectura de Alto Nivel

```
┌─────────────────────────────────────────────────────────────────────┐
│                         CLIENTE (Frontend)                          │
│  React + TypeScript + Tailwind CSS                                  │
│  ┌─────────────────┐ ┌─────────────────┐ ┌─────────────────────┐   │
│  │  Médico titular │ │   Asistente     │ │   Portal Paciente   │   │
│  │  (dueño)        │ │   (secretario)  │ │  Citas/Recetas/     │   │
│  │  Dashboard      │ │  Agenda/Facturas│ │  Facturas           │   │
│  └─────────────────┘ └─────────────────┘ └─────────────────────┘   │
└──────────────────┬──────────────────────────────────────────────────┘
                   │ HTTPS / JSON (REST)
                   ▼
┌─────────────────────────────────────────────────────────────────────┐
│                       GATEWAY / API (Backend)                       │
│  Node.js (NestJS) o Python (FastAPI)                                │
│  ┌──────────────┬──────────────┬──────────────┬────────────────┐   │
│  │   Auth       │  Pacientes   │  Citas       │  Consultas     │   │
│  │   Facturas   │  Recetas     │  SENIAT      │  Notificaciones│   │
│  │   Clínica    │  Especialidad│              │                │   │
│  │  (config)    │  (personal.) │              │                │   │
│  └──────────────┴──────────────┴──────────────┴────────────────┘   │
│  JWT · CORS · Rate limiting · Validación de entrada                 │
└──────────────────┬──────────────────────────────────────────────────┘
                   │ TCP / SQL
                   ▼
┌─────────────────────────────────────────────────────────────────────┐
│                      BASE DE DATOS (PostgreSQL)                     │
│  pgcrypto · UUID · JSONB · Zona horaria America/Caracas              │
└──────────────────┬──────────────────────────────────────────────────┘
                   │
        ┌──────────┼──────────┐
        ▼          ▼          ▼
┌──────────┐ ┌──────────┐ ┌──────────────┐
│  Correo  │ │ WhatsApp │ │   SENIAT     │
│  (SES/   │ │ Business │ │  Web Service │
│  SendGrid│ │  API     │ │  (XML firmado│
│  )       │ │ (Meta)   │ │   + PDF QR)  │
└──────────┘ └──────────┘ └──────────────┘
```

### 3.1 Principios de Diseño

1. **Un solo consultorio, una especialidad activa:** el médico configura su especialidad una sola vez; eso determina plantillas, aranceles, tipos de receta y CIE-10 relevantes.
2. **Personalización dinámica por especialidad:** los formularios de consulta se renderizan según la especialidad configurada en `clinic_config`.
3. **API-first:** el backend expone REST; el frontend consume exclusivamente vía API.
4. **Datos sensibles cifrados:** cédula, RIF, historial clínico y recetas se cifran en reposo (AES-256).
5. **Zona horaria única:** todas las fechas se almacenan en UTC y se muestran en `America/Caracas` (UTC-4).
6. **Moneda única:** cálculos internos en VES; conversión USD opcional con tipo de cambio BCV del día.
7. **Idempotencia:** operaciones de facturación y envío de notificaciones usan claves de idempotencia para evitar duplicados.
8. **Auditoría inmutable:** cada acceso o modificación a datos clínicos queda registrado con usuario, IP y timestamp.

---

## 3.5 Usuarios y Roles Personalizables

El sistema no tiene roles hardcodeados. En su lugar, utiliza un modelo de **roles y permisos dinámicos** donde el administrador puede crear, editar y eliminar roles, asignándoles permisos granulares sobre cada recurso del sistema.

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

---


## 4. Especificaciones Técnicas por Capa

### 4.1 Frontend

| Especificación | Detalle |
|----------------|---------|
| Framework | React 18+ con TypeScript |
| Estilos | Tailwind CSS + diseño responsivo (mobile-first) |
| Gestión de estado | React Query (servidor) + Zustand o Context (cliente) |
| Formularios | React Hook Form + Zod (validación) |
| Fechas | `date-fns-tz` con zona horaria `America/Caracas` |
| Moneda | Formateo Intl con soporte para VES (Bs.), USD ($) y COP ($), según configuración del consultorio |
| PDF | Generación del lado del cliente (`jspdf` o similar) para previsualización; PDF final generado por backend |
| Accesibilidad | WCAG 2.1 AA: contraste, navegación por teclado, ARIA labels, texto alternativo |
| PWA | Opcional: service worker para caché de citas y recetas |
| Errores | Toasts + páginas de error 404/500/403 |

**Regla obligatoria:** antes de implementar cualquier componente UI, ejecutar `modern-web-guidance` con la consulta correspondiente (ej. `"responsive data table"`, `"confirmation modal dialog"`, `"form validation"`, `"accessible date picker"`, `"dynamic form fields"`).

---

### 4.2 Backend

| Especificación | Detalle |
|----------------|---------|
| Runtime | Node.js 20+ (NestJS) o Python 3.11+ (FastAPI) |
| Lenguaje | TypeScript (estricto) o Python con type hints |
| API | RESTful con OpenAPI 3.0 (Swagger) |
| Autenticación | JWT (access token 15 min, refresh token 7 días) + bcrypt/argon2 |
| Autorización | RBAC por roles (medico_titular, asistente, patient) |
| Validación de entrada | Zod (TS) o Pydantic (Python) en todos los endpoints |
| Manejo de errores | Estándar RFC 7807 (Problem Details) |
| Logging | Structured logs (JSON) con request ID trazable |
| Tareas programadas | Recordatorios diarios (cron: 08:00 VET), cierre de facturas diarias |
| Colas de mensajes | BullMQ (Redis) o Celery para envío de correos y WhatsApp |

---

### 4.3 Base de Datos

| Especificación | Detalle |
|----------------|---------|
| Motor | PostgreSQL 15+ |
| Extensión | `pgcrypto` (UUIDs genéricos, cifrado) |
| Identificadores | UUID v4 para todas las claves primarias |
| Zona horaria | `America/Caracas` (UTC-4) en `TIMESTAMPTZ` |
| Monedas soportadas | VES (Bolívar Digital), USD (Dólar), COP (Peso Colombiano) — configurable por consultorio |
| IVA | Tasa configurable por consultorio (porcentaje decimal, ej. 16.00), no hardcodeado |
| Campos sensibles | Cifrados con `pgp_sym_encrypt` o cifrado a nivel de aplicación |
| JSONB | Plantillas dinámicas de consulta por especialidad, signos vitales, configuración de especialidad |
| Índices | Cédula, RIF, email, teléfono, fechas de cita, estados |
| Soft delete | Campo `deleted_at` en tablas maestras |
| Migraciones | Versionadas (Flyway, Alembic o similares) |

---

## 5. Modelo de Datos Detallado

### 5.1 Configuración del Consultorio (única)

```
clinic_config
-------------
id UUID PK
name VARCHAR(200) NOT NULL              -- Nombre del consultorio
rif VARCHAR(15) UNIQUE NOT NULL         -- RIF del consultorio (J-00000000-0)
address TEXT NOT NULL
city VARCHAR(100)
state VARCHAR(100)
phone VARCHAR(30)
whatsapp VARCHAR(30)                    -- +58XXXXXXXXXX
email VARCHAR(255)
specialty_id UUID FK specialties        -- Especialidad configurada (una sola)
specialty_config JSONB                  -- Personalización: plantillas, CIE-10 frecuentes, tipos de receta permitidos
consultation_fee NUMERIC(14,2) DEFAULT 0  -- Arancel de consulta
currency CHAR(3) DEFAULT 'VES'          -- Moneda del arancel: VES, USD, COP
tax_rate NUMERIC(5,2) DEFAULT 16.00     -- Tasa de IVA configurable (porcentaje, ej. 16.00)
mpps_registration VARCHAR(50)           -- Registro MPPS
license_number VARCHAR(50)              -- Licencia Colegio de Médicos
establishment_code VARCHAR(20)          -- Código establecimiento SENIAT
point_of_sale VARCHAR(20)               -- Punto de emisión SENIAT
is_active BOOLEAN DEFAULT TRUE
created_at, updated_at TIMESTAMPTZ

currency_rates                          -- Tasas de conversión entre monedas
-------------
id UUID PK
from_currency CHAR(3) NOT NULL          -- VES, USD, COP
to_currency CHAR(3) NOT NULL            -- VES, USD, COP
rate NUMERIC(14,6) NOT NULL             -- Tasa de conversión
effective_date DATE NOT NULL            -- Fecha desde la cual aplica la tasa
source VARCHAR(50) DEFAULT 'BCV'        -- Origen de la tasa (BCV, manual, etc.)
created_at TIMESTAMPTZ DEFAULT NOW()
UNIQUE(from_currency, to_currency, effective_date)
```

### 5.2 Usuarios

```
roles
-----
id UUID PK
name VARCHAR(50) UNIQUE NOT NULL          -- administrador, medico_titular, asistente, patient, o rol personalizado
description TEXT
is_system BOOLEAN DEFAULT FALSE           -- true para roles del sistema (no eliminables), false para roles personalizados
is_active BOOLEAN DEFAULT TRUE
created_at TIMESTAMPTZ DEFAULT NOW()
updated_at TIMESTAMPTZ DEFAULT NOW()

permissions
---------
id UUID PK
name VARCHAR(100) UNIQUE NOT NULL         -- users:read, users:write, appointments:read, invoices:send_seniat, etc.
resource VARCHAR(50) NOT NULL             -- users, appointments, patients, invoices, prescriptions, clinic_config, reports, audit_logs
action VARCHAR(50) NOT NULL               -- read, write, delete, send, approve, export
description TEXT
created_at TIMESTAMPTZ DEFAULT NOW()

role_permissions                            -- Asociación muchos-a-muchos entre roles y permisos
-------------
id UUID PK
role_id UUID FK roles ON DELETE CASCADE
permission_id UUID FK permissions ON DELETE CASCADE
granted_at TIMESTAMPTZ DEFAULT NOW()
UNIQUE(role_id, permission_id)

users
-----
id UUID PK
email VARCHAR(255) UNIQUE NOT NULL
password_hash VARCHAR(255) NOT NULL
full_name VARCHAR(200) NOT NULL
cedula VARCHAR(20) NOT NULL             -- V-12345678
rif VARCHAR(15) UNIQUE                  -- RIF si es persona natural
role_id UUID FK roles                   -- Rol asignado (administrador, medico_titular, asistente, patient, o rol personalizado)
clinic_config_id UUID FK clinic_config
license_number VARCHAR(50)              -- Solo médico titular
mpps_registration VARCHAR(50)           -- Solo médico titular
phone VARCHAR(30)
whatsapp VARCHAR(30)
address TEXT
time_zone VARCHAR(50) DEFAULT 'America/Caracas'
is_active BOOLEAN DEFAULT TRUE
email_verified_at TIMESTAMPTZ
created_at, updated_at, deleted_at TIMESTAMPTZ
```

### 5.3 Especialidades y Personalización

```
specialties
-----------
id UUID PK
code VARCHAR(10) UNIQUE NOT NULL        -- MG, PED, GYN, CAR, NUT, PSY, etc.
name VARCHAR(100) NOT NULL              -- Medicina General, Pediatría...
description TEXT
handles_controlled_substances BOOLEAN DEFAULT FALSE
default_duration_min INTEGER DEFAULT 30
is_active BOOLEAN DEFAULT TRUE

specialty_templates                       -- Plantillas BASE del sistema por especialidad (solo lectura para el médico)
-------------
id UUID PK
specialty_id UUID FK specialties
template_name VARCHAR(100)              -- Consulta general, Control prenatal, Control cardiológico
fields JSONB                            -- Campos base del formulario (antecedentes, examen físico, etc.) definidos por el sistema
is_system BOOLEAN DEFAULT TRUE          -- Indica que es una plantilla base del sistema, no editable directamente
created_at TIMESTAMPTZ DEFAULT NOW()

clinic_consultation_templates           -- Plantilla PERSONALIZADA del consultorio (el médico puede editarla)
-------------
id UUID PK
clinic_config_id UUID FK clinic_config ON DELETE CASCADE
specialty_id UUID FK specialties
template_name VARCHAR(100) NOT NULL     -- Nombre que le da el médico a su plantilla
base_template_id UUID FK specialty_templates -- Plantilla base del sistema de la cual se derivó
fields JSONB NOT NULL                   -- Campos personalizados: [{name, label, type, required, options, order, visible}]
is_active BOOLEAN DEFAULT TRUE          -- Plantilla activa actualmente para este consultorio
created_by UUID FK users                -- Médico que creó/personalizó la plantilla
created_at TIMESTAMPTZ DEFAULT NOW()
updated_at TIMESTAMPTZ DEFAULT NOW()

specialty_icd10                         -- CIE-10 frecuentes por especialidad
-------------
id UUID PK
specialty_id UUID FK specialties
icd10_code VARCHAR(10) FK icd10_codes
is_primary BOOLEAN DEFAULT FALSE
```

### 5.4 Pacientes

```
patients
--------
id UUID PK
cedula_type VARCHAR(1) DEFAULT 'V'      -- V, E
cedula_number VARCHAR(12)
cedula VARCHAR(20) STORED (cedula_type || '-' || cedula_number)
first_name VARCHAR(100) NOT NULL
last_name VARCHAR(100) NOT NULL
full_name VARCHAR(220) STORED
birth_date DATE NOT NULL
gender VARCHAR(20)
blood_type VARCHAR(5)
phone VARCHAR(30)
whatsapp VARCHAR(30)
email VARCHAR(255)
address TEXT
state VARCHAR(100)
city VARCHAR(100)
parish VARCHAR(100)
ivss_number VARCHAR(20)
emergency_contact_name VARCHAR(200)
emergency_contact_phone VARCHAR(30)
allergies TEXT
chronic_conditions TEXT
current_medications TEXT
consent_data_processing BOOLEAN DEFAULT FALSE
consent_marketing BOOLEAN DEFAULT FALSE
consent_whatsapp BOOLEAN DEFAULT FALSE
created_by UUID FK users
created_at, updated_at, deleted_at TIMESTAMPTZ
```

### 5.5 Citas

```
appointments
------------
id UUID PK
patient_id UUID FK patients ON DELETE CASCADE
doctor_id UUID FK users ON DELETE CASCADE
specialty_id UUID FK specialties
appointment_date TIMESTAMPTZ NOT NULL   -- America/Caracas
duration_min INTEGER DEFAULT 30
type VARCHAR(50) DEFAULT 'first_visit'  -- first_visit, control, post_op, telemedicine, home_visit
status VARCHAR(30) DEFAULT 'scheduled'  -- scheduled, confirmed, completed, cancelled_patient, cancelled_doctor, no_show
reason TEXT
notes TEXT
price NUMERIC(14,2) DEFAULT 0           -- Monto de la cita
currency CHAR(3) DEFAULT 'VES'          -- Moneda: VES, USD, COP
reminder_48h_sent BOOLEAN DEFAULT FALSE
reminder_24h_sent BOOLEAN DEFAULT FALSE
confirmation_sent BOOLEAN DEFAULT FALSE
created_at TIMESTAMPTZ DEFAULT NOW()
updated_at TIMESTAMPTZ DEFAULT NOW()
cancelled_at TIMESTAMPTZ
cancelled_reason TEXT
```

### 5.6 Consultas Clínicas (usando plantilla personalizada del consultorio)

```
consultations
-------------
id UUID PK
appointment_id UUID FK appointments ON DELETE CASCADE
patient_id UUID FK patients ON DELETE CASCADE
doctor_id UUID FK users ON DELETE CASCADE
clinic_consultation_template_id UUID FK clinic_consultation_templates -- Plantilla usada en esta consulta
consultation_date TIMESTAMPTZ DEFAULT NOW()
chief_complaint TEXT
history_present_illness TEXT
past_medical_history TEXT
family_history TEXT
social_history TEXT
physical_exam TEXT                      -- Examen físico según plantilla personalizada
vital_signs JSONB                       -- {temperature, pulse, rr, bp_sys, bp_dia, weight, height, spo2, ...}
custom_fields_values JSONB              -- Valores de los campos dinámicos personalizados: {campo_id: valor, ...}
treatment_plan TEXT
follow_up_instructions TEXT
medical_leave_days INTEGER DEFAULT 0
medical_leave_start DATE
medical_leave_end DATE
signed BOOLEAN DEFAULT FALSE
signed_at TIMESTAMPTZ
digital_signature_hash TEXT
created_at TIMESTAMPTZ DEFAULT NOW()
updated_at TIMESTAMPTZ DEFAULT NOW()

consultation_diagnoses
----------------------
id UUID PK
consultation_id UUID FK consultations ON DELETE CASCADE
icd10_code VARCHAR(10) FK icd10_codes
is_primary BOOLEAN DEFAULT FALSE
notes TEXT
```

### 5.7 Recetas Médicas

```
prescription_types
------------------
id UUID PK
name VARCHAR(100) NOT NULL              -- Común, Estupefaciente, Psicotrópico
code VARCHAR(20) UNIQUE NOT NULL        -- COMMON, NARCOTIC, PSYCHOTROPIC
requires_special_form BOOLEAN DEFAULT FALSE
max_renewals INTEGER DEFAULT 0

medications
-----------
id UUID PK
dcn VARCHAR(200) NOT NULL               -- Denominación Común Internacional
brand_name VARCHAR(200)
concentration VARCHAR(100)
pharmaceutical_form VARCHAR(100)
mpps_registration_number VARCHAR(50)    -- Registro sanitario MPPS
is_controlled BOOLEAN DEFAULT FALSE
controlled_schedule VARCHAR(20)
is_active BOOLEAN DEFAULT TRUE

prescriptions
-------------
id UUID PK
consultation_id UUID FK consultations ON DELETE CASCADE
patient_id UUID FK patients ON DELETE CASCADE
doctor_id UUID FK users ON DELETE CASCADE
prescription_type_id UUID FK prescription_types
prescription_number VARCHAR(50) UNIQUE
issue_date TIMESTAMPTZ DEFAULT NOW()
valid_until DATE
renewal_count INTEGER DEFAULT 0
max_renewals INTEGER DEFAULT 0
diagnosis_summary TEXT
instructions TEXT
signed BOOLEAN DEFAULT FALSE
signed_at TIMESTAMPTZ
digital_signature_hash TEXT
sent_email BOOLEAN DEFAULT FALSE
sent_whatsapp BOOLEAN DEFAULT FALSE
created_at TIMESTAMPTZ DEFAULT NOW()
updated_at TIMESTAMPTZ DEFAULT NOW()

prescription_items
------------------
id UUID PK
prescription_id UUID FK prescriptions ON DELETE CASCADE
medication_id UUID FK medications
medication_name TEXT NOT NULL
dcn TEXT
dosage TEXT
route VARCHAR(50)
frequency TEXT
duration_days INTEGER
quantity INTEGER
refills INTEGER DEFAULT 0
instructions TEXT
```

### 5.8 Facturación (SENIAT)

```
invoice_series
--------------
id UUID PK
clinic_config_id UUID FK clinic_config
series_code VARCHAR(10) NOT NULL
establishment_code VARCHAR(20)
point_of_sale VARCHAR(20)
last_number INTEGER DEFAULT 0
is_active BOOLEAN DEFAULT TRUE

invoices
--------
id UUID PK
invoice_number VARCHAR(50) UNIQUE NOT NULL
series_id UUID FK invoice_series
appointment_id UUID FK appointments
consultation_id UUID FK consultations
patient_id UUID FK patients
user_id UUID FK users
rif_issuer VARCHAR(15) NOT NULL
rif_customer VARCHAR(15)
customer_name VARCHAR(200)
customer_address TEXT
issue_date TIMESTAMPTZ DEFAULT NOW()
due_date TIMESTAMPTZ
subtotal NUMERIC(14,2) DEFAULT 0
tax_rate NUMERIC(5,2) DEFAULT 16.00     -- Tasa de IVA aplicada (snapshot de clinic_config.tax_rate)
tax_amount NUMERIC(14,2) DEFAULT 0     -- IVA calculado
retention_amount NUMERIC(14,2) DEFAULT 0 -- ISLR
total NUMERIC(14,2) DEFAULT 0
currency CHAR(3) DEFAULT 'VES'          -- Moneda: VES, USD, COP
exchange_rate NUMERIC(14,6)             -- Tasa de conversión al momento de emitir (ej. VES→USD)
payment_method VARCHAR(50)             -- cash, transfer, mobile_payment, pos, usd_cash
status VARCHAR(30) DEFAULT 'draft'     -- draft, sent_to_seniat, authorized, annulled, paid
seniat_authorization_number VARCHAR(100)
seniat_control_code VARCHAR(100)
seniat_authorized_at TIMESTAMPTZ
seniat_response_xml TEXT
pdf_url TEXT
xml_url TEXT
qr_data TEXT
annulled_at TIMESTAMPTZ
annulled_reason TEXT
created_at TIMESTAMPTZ DEFAULT NOW()
updated_at TIMESTAMPTZ DEFAULT NOW()

invoice_items
-------------
id UUID PK
invoice_id UUID FK invoices ON DELETE CASCADE
description TEXT NOT NULL
quantity NUMERIC(10,2) DEFAULT 1
unit_price NUMERIC(14,2) DEFAULT 0
line_total NUMERIC(14,2) DEFAULT 0
tax_rate NUMERIC(5,2)                   -- Tasa de IVA aplicada en este ítem
tax_amount NUMERIC(14,2) DEFAULT 0

invoice_tax_lines
-----------------
id UUID PK
invoice_id UUID FK invoices ON DELETE CASCADE
tax_type VARCHAR(20) NOT NULL           -- VAT, ISLR_WITHHOLDING
rate NUMERIC(5,2)
base_amount NUMERIC(14,2)
amount NUMERIC(14,2)

payments
--------
id UUID PK
invoice_id UUID FK invoices ON DELETE CASCADE
amount NUMERIC(14,2) NOT NULL
currency CHAR(3) DEFAULT 'VES'
method VARCHAR(50) NOT NULL             -- cash, transfer, mobile_payment, pos, usd_cash
reference VARCHAR(100)
paid_at TIMESTAMPTZ DEFAULT NOW()
notes TEXT

seniat_authorization_logs
-------------------------
id UUID PK
invoice_id UUID FK invoices
request_xml TEXT
response_xml TEXT
status_code INTEGER
response_status VARCHAR(50)             -- accepted, rejected, error
authorization_number VARCHAR(100)
control_code VARCHAR(100)
error_message TEXT
requested_at TIMESTAMPTZ DEFAULT NOW()
authorized_at TIMESTAMPTZ
```

### 5.9 Notificaciones y Auditoría

```
notification_templates
----------------------
id UUID PK
name VARCHAR(100) NOT NULL
channel VARCHAR(20) NOT NULL            -- whatsapp, email, sms
whatsapp_template_name VARCHAR(100)     -- Nombre de plantilla aprobada por Meta
subject VARCHAR(200)
body_template TEXT NOT NULL
variables JSONB DEFAULT '[]'
is_active BOOLEAN DEFAULT TRUE

notification_logs
-----------------
id UUID PK
patient_id UUID FK patients
appointment_id UUID FK appointments
invoice_id UUID FK invoices
prescription_id UUID FK prescriptions
channel VARCHAR(20) NOT NULL
recipient VARCHAR(100) NOT NULL
template_id UUID FK notification_templates
subject VARCHAR(200)
body TEXT
status VARCHAR(30) DEFAULT 'pending'    -- pending, sent, delivered, read, failed, bounced
provider_message_id VARCHAR(100)
provider_status VARCHAR(100)
error_message TEXT
sent_at, delivered_at, read_at TIMESTAMPTZ
created_at TIMESTAMPTZ DEFAULT NOW()

audit_logs
----------
id UUID PK
user_id UUID FK users
action VARCHAR(100) NOT NULL
table_name VARCHAR(50)
record_id UUID
old_values JSONB
new_values JSONB
ip_address INET
created_at TIMESTAMPTZ DEFAULT NOW()
```

---

## 6. Especificaciones de la API REST

### 6.1 Convenciones

- Base URL: `https://api.medical-system.test/v1`
- Formato: JSON
- Autenticación: `Authorization: Bearer <access_token>`
- Errores: RFC 7807 (`type`, `title`, `status`, `detail`, `instance`)
- Fechas: ISO 8601 con zona horaria (`2026-12-09T14:30:00-04:00`)
- Moneda: números decimales con 2 decimales en la moneda configurada (VES, USD o COP)

### 6.2 Endpoints Principales

#### Administración del Sistema
| Método | Endpoint | Descripción | Rol |
|--------|----------|-------------|-----|
| GET | `/admin/users` | Listar todos los usuarios del sistema | administrador |
| POST | `/admin/users` | Crear usuario (asignando rol existente) | administrador |
| PATCH | `/admin/users/:id` | Actualizar rol y estado de usuario | administrador |
| DELETE | `/admin/users/:id` | Desactivar usuario | administrador |
| GET | `/admin/clinics` | Listar consultorios registrados | administrador |
| GET | `/admin/reports` | Reportes globales de facturación y actividad | administrador |
| GET | `/admin/audit-logs` | Ver logs de auditoría del sistema | administrador |
| GET | `/admin/settings` | Configuración global del sistema (SENIAT, tasas de cambio, IVA por defecto) | administrador |
| PUT | `/admin/settings` | Actualizar configuración global | administrador |

#### Gestión de Roles y Permisos
| Método | Endpoint | Descripción | Rol |
|--------|----------|-------------|-----|
| GET | `/admin/roles` | Listar todos los roles del sistema | administrador |
| POST | `/admin/roles` | Crear un nuevo rol personalizado | administrador |
| GET | `/admin/roles/:id` | Obtener detalle de un rol con sus permisos | administrador |
| PUT | `/admin/roles/:id` | Actualizar nombre y descripción de un rol | administrador |
| DELETE | `/admin/roles/:id` | Eliminar un rol personalizado (no roles de sistema) | administrador |
| GET | `/admin/permissions` | Listar todos los permisos disponibles | administrador |
| GET | `/admin/roles/:id/permissions` | Listar permisos asignados a un rol | administrador |
| POST | `/admin/roles/:id/permissions` | Asignar uno o más permisos a un rol | administrador |
| DELETE | `/admin/roles/:id/permissions/:permission_id` | Revocar un permiso de un rol | administrador |

#### Configuración del consultorio
| Método | Endpoint | Descripción | Rol |
|--------|----------|-------------|-----|
| GET | `/clinic/config` | Obtener configuración del consultorio | medico_titular, asistente |
| PUT | `/clinic/config` | Actualizar configuración (especialidad, arancel, RIF, etc.) | medico_titular |
| GET | `/clinic/specialties` | Listar especialidades disponibles | medico_titular |

#### Autenticación
| Método | Endpoint | Descripción | Rol |
|--------|----------|-------------|-----|
| POST | `/auth/login` | Iniciar sesión | Público |
| POST | `/auth/refresh` | Renovar access token | Público |
| POST | `/auth/logout` | Cerrar sesión | Autenticado |

#### Usuarios
| Método | Endpoint | Descripción | Rol |
|--------|----------|-------------|-----|
| GET | `/users` | Listar usuarios del consultorio | medico_titular |
| POST | `/users` | Crear asistente | medico_titular |
| GET | `/users/:id` | Obtener usuario | medico_titular, propio |
| PATCH | `/users/:id` | Actualizar usuario | medico_titular, propio |

#### Pacientes
| Método | Endpoint | Descripción | Rol |
|--------|----------|-------------|-----|
| GET | `/patients` | Listar pacientes | medico_titular, asistente |
| POST | `/patients` | Crear paciente | medico_titular, asistente |
| GET | `/patients/:id` | Detalle de paciente | medico_titular, asistente, propio |
| PATCH | `/patients/:id` | Actualizar paciente | medico_titular, asistente |

#### Citas
| Método | Endpoint | Descripción | Rol |
|--------|----------|-------------|-----|
| GET | `/appointments` | Listar citas (filtro por fecha, estado) | medico_titular, asistente |
| POST | `/appointments` | Crear cita | medico_titular, asistente |
| PATCH | `/appointments/:id` | Actualizar/cancelar cita | medico_titular, asistente |
| GET | `/appointments/:id` | Detalle de cita | medico_titular, asistente, propio |
| POST | `/appointments/:id/confirm` | Confirmar cita | asistente, medico_titular |

#### Consultas
| Método | Endpoint | Descripción | Rol |
|--------|----------|-------------|-----|
| GET | `/consultations` | Listar consultas | medico_titular |
| POST | `/consultations` | Crear consulta (vinculada a cita) | medico_titular |
| GET | `/consultations/:id` | Detalle de consulta | medico_titular, propio |
| PATCH | `/consultations/:id` | Editar consulta (antes de firmar) | medico_titular |
| POST | `/consultations/:id/sign` | Firmar consulta digitalmente | medico_titular |

#### Recetas
| Método | Endpoint | Descripción | Rol |
|--------|----------|-------------|-----|
| GET | `/prescriptions` | Listar recetas | medico_titular, propio |
| POST | `/prescriptions` | Emitir receta | medico_titular |
| GET | `/prescriptions/:id` | Detalle de receta | medico_titular, propio |
| POST | `/prescriptions/:id/send` | Enviar por correo/WhatsApp | medico_titular |
| GET | `/prescriptions/:id/pdf` | Descargar PDF de receta | medico_titular, propio |

#### Facturas
| Método | Endpoint | Descripción | Rol |
|--------|----------|-------------|-----|
| GET | `/invoices` | Listar facturas | medico_titular, asistente |
| POST | `/invoices` | Crear borrador de factura | asistente, medico_titular |
| POST | `/invoices/:id/send-seniat` | Enviar al SENIAT | asistente, medico_titular |
| GET | `/invoices/:id/pdf` | Descargar PDF autorizado | medico_titular, asistente, propio |
| POST | `/invoices/:id/payments` | Registrar pago | asistente, medico_titular |
| GET | `/invoices/reports` | Reportes de recaudación | medico_titular |

#### Notificaciones
| Método | Endpoint | Descripción | Rol |
|--------|----------|-------------|-----|
| GET | `/notifications` | Historial de envíos | medico_titular |
| POST | `/notifications/send` | Envío manual forzado | asistente, medico_titular |

---

## 7. Integración con SENIAT (Facturación Electrónica)

### 7.1 Flujo Técnico

```
1. POST /invoices/{id}/send-seniat
   │
   ▼
2. Validar datos del consultorio (RIF, certificado digital, establecimiento, punto de venta)
3. Generar XML de factura electrónica (estándar SENIAT venezolano)
4. Firmar XML con certificado del consultorio
5. Enviar al web service del SENIAT
6. Respuesta:
   ├─ Aceptado → guardar número de autorización, código de control
   └─ Rechazado → guardar error en seniat_authorization_logs
7. Generar PDF con código de control y QR de verificación
8. Actualizar estado de factura a 'authorized'
9. Enviar PDF al paciente (correo + WhatsApp)
```

### 7.2 Estructura del XML (Referencial)

```xml
<FacturaElectronica>
  <Emisor>
    <RIF>J-00000000-0</RIF>
    <RazonSocial>Consultorio Médico Especializado</RazonSocial>
    <Direccion>...</Direccion>
    <Telefono>...</Telefono>
    <Establecimiento>001</Establecimiento>
    <PuntoVenta>001</PuntoVenta>
  </Emisor>
  <Receptor>
    <RIFoCedula>V-12345678</RIFoCedula>
    <Nombre>Juan Pérez</Nombre>
    <Direccion>...</Direccion>
  </Receptor>
  <Factura>
    <Serie>A</Serie>
    <Numero>000001234</Numero>
    <Fecha>2026-12-09T10:30:00-04:00</Fecha>
    <Moneda>VES</Moneda>
    <TasaIVA>16.00</TasaIVA>
    <TipoCambio>35.5000</TipoCambio>
  </Factura>
  <Items>
    <Item>
      <Descripcion>Consulta médica especializada</Descripcion>
      <Cantidad>1</Cantidad>
      <PrecioUnitario>10.00</PrecioUnitario>
      <Monto>10.00</Monto>
      <IVA>1.60</IVA>
    </Item>
  </Items>
  <Totales>
    <Subtotal>10.00</Subtotal>
    <IVA>1.60</IVA>
    <Total>11.60</Total>
  </Totales>
  <AutorizacionSENIAT>
    <NumeroAutorizacion>...</NumeroAutorizacion>
    <CodigoControl>...</CodigoControl>
    <FechaAutorizacion>...</FechaAutorizacion>
  </AutorizacionSENIAT>
</FacturaElectronica>
```

> **Nota:** El esquema oficial depende de la resolución SENIAT vigente. Validar con contador público antes de implementar.

### 7.3 Códigos de Estado SENIAT

| Estado | Significado | Acción |
|--------|-------------|--------|
| `draft` | Borrador, no enviado | Editable |
| `sent_to_seniat` | Enviado, esperando respuesta | No editable |
| `authorized` | Autorizada por SENIAT | Solo lectura, PDF disponible |
| `annulled` | Anulada | Requiere motivo, no se puede pagar |
| `paid` | Pagada | Relacionada con registro en `payments` |

---

## 8. Integración con WhatsApp Business

### 8.1 Flujo de Recordatorios

```
Cita programada (J-7 días)
      │
      ▼
Envío confirmación inmediata (plantilla appointment_confirmation)
      │
      ├─► J-48 horas: appointment_reminder_48h (mensaje según especialidad)
      │
      ├─► J-24 horas: appointment_reminder_24h (mensaje según especialidad)
      │
      ├─► Día de la cita: mensaje de bienvenida + indicaciones
      │
      └─► Post-cita: aviso receta/factura disponible (enlace seguro)
```

### 8.2 Plantillas (pendiente de aprobación en Meta)

| Plantilla | Canal | Uso | Variables |
|-----------|-------|-----|-----------|
| `appointment_confirmation` | WhatsApp | Confirmación de cita | nombre, doctor, fecha, hora, dirección |
| `appointment_reminder_48h` | WhatsApp | Recordatorio 48h | nombre, doctor, fecha, hora, indicaciones_especialidad |
| `appointment_reminder_24h` | WhatsApp | Recordatorio 24h | nombre, doctor, fecha, hora, dirección |
| `prescription_ready` | WhatsApp | Receta lista | nombre, doctor, enlace seguro |
| `invoice_ready` | WhatsApp | Factura lista | nombre, número factura, monto, enlace |
| `payment_reminder` | WhatsApp | Pago pendiente | nombre, número factura, monto |

### 8.3 Reglas de Privacidad

- **No enviar datos clínicos sensibles por WhatsApp** (solo avisos generales).
- **Consentimiento explícito:** `patients.consent_whatsapp` debe ser `true`.
- **Enlace seguro:** recetas y facturas se descargan desde el portal del paciente autenticado.
- **Horarios:** envíos solo entre 08:00 y 20:00 (VET).

---

## 9. Personalización por Especialidad y Plantillas Dinámicas

### 9.1 Carga automática por especialidad

Cuando el médico configura su especialidad en `clinic_config`, el sistema carga automáticamente desde `specialty_templates` (plantillas base del sistema):

| Campo | Origen | Uso |
|-------|--------|-----|
| `specialty_id` | `specialties` | Determina la especialidad activa |
| `specialty_config.fields` | JSONB | Campos base del formulario de consulta (antecedentes, examen físico) |
| `specialty_config.vital_signs` | JSONB | Signos vitales por defecto a mostrar |
| `specialty_config.icd10_frequent` | Array de códigos CIE-10 | Códigos sugeridos en diagnóstico |
| `specialty_config.handles_controlled` | Boolean | Si permite recetas de estupefacientes |
| `specialty_config.default_fee` | NUMERIC | Arancel sugerido en moneda del consultorio |
| `specialty_config.reminder_messages` | JSONB | Mensajes de recordatorio personalizados |

**Ejemplo de `specialty_config` para Cardiología:**
```json
{
  "fields": ["antecedentes_cardiacos", "examen_fisico_cardiaco", "ecg", "eco_doppler"],
  "vital_signs": ["bp_sys", "bp_dia", "pulse", "spo2"],
  "icd10_frequent": ["I10", "I25.10", "I11.0", "I50.9"],
  "handles_controlled": false,
  "default_fee": 15.00,
  "reminder_messages": {
    "confirmation": "Hola {{nombre}}, su cita de cardiología con el Dr. {{doctor}} está confirmada para el {{fecha}} a las {{hora}}. Traiga sus electrocardiogramas previos.",
    "reminder_48h": "Le recordamos su cita de cardiología en 48 horas: {{fecha}} a las {{hora}}.",
    "reminder_24h": "Mañana tiene su consulta de cardiología a las {{hora}}. Llegue 10 minutos antes."
  }
}
```

### 9.2 Personalización de la plantilla por el médico

El médico **no está limitado** a los campos base del sistema. A través de `clinic_consultation_templates`, puede:

1. **Crear su propia plantilla** basada en la plantilla base de su especialidad (`base_template_id` apunta a `specialty_templates`).
2. **Agregar campos personalizados** (ej. "Nivel de dolor (1-10)", "Último control de glucosa", "Reacciones a medicamentos previos").
3. **Quitar campos** que no considere relevantes para su práctica.
4. **Reordenar campos** arrastrando y soltando en la interfaz.
5. **Modificar etiquetas** (ej. cambiar "Presión Arterial" por "TA (mmHg)").
6. **Definir tipos de campo**: texto, número, fecha, selección única, selección múltiple, casilla de verificación, área de texto.
7. **Marcar campos como obligatorios u opcionales**.
8. **Definir opciones predefinidas** para campos de selección.

**Estructura de `fields` en `clinic_consultation_templates`:**
```json
[
  {
    "id": "campo_001",
    "name": "antecedentes_cardiacos",
    "label": "Antecedentes Cardiacos",
    "type": "textarea",
    "required": true,
    "order": 1,
    "visible": true
  },
  {
    "id": "campo_002",
    "name": "nivel_dolor",
    "label": "Nivel de Dolor (1-10)",
    "type": "number",
    "required": false,
    "min": 1,
    "max": 10,
    "order": 2,
    "visible": true
  },
  {
    "id": "campo_003",
    "name": "tipo_dolor",
    "label": "Tipo de Dolor",
    "type": "select",
    "required": false,
    "options": ["Agudo", "Crónico", "Opresivo", "Punzante"],
    "order": 3,
    "visible": true
  },
  {
    "id": "campo_004",
    "name": "ecg",
    "label": "Resultado ECG",
    "type": "select",
    "required": false,
    "options": ["Normal", "Anormal", "No realizado"],
    "order": 4,
    "visible": false
  }
]
```

### 9.3 Flujo de uso en una consulta

1. El médico abre una nueva consulta para un paciente.
2. El sistema carga la `clinic_consultation_templates` activa de su consultorio.
3. El formulario se renderiza dinámicamente con los campos personalizados.
4. El médico diligencia los campos y los valores se guardan en `consultations.custom_fields_values`:
   ```json
   {
     "campo_001": "Hipertensión arterial, infarto previo en 2020",
     "campo_002": "7",
     "campo_003": "Opresivo"
   }
   ```
5. Los campos base (antecedentes, examen físico general, CIE-10, tratamiento) permanecen en sus columnas dedicadas para compatibilidad y reportes.

### 9.4 Endpoints adicionales para plantillas personalizadas

| Método | Endpoint | Descripción | Rol |
|--------|----------|-------------|-----|
| GET | `/clinic/consultation-templates` | Listar plantillas personalizadas del consultorio | medico_titular |
| POST | `/clinic/consultation-templates` | Crear plantilla personalizada basada en una base | medico_titular |
| GET | `/clinic/consultation-templates/:id` | Obtener plantilla con sus campos | medico_titular |
| PUT | `/clinic/consultation-templates/:id` | Actualizar campos, orden, visibilidad de la plantilla | medico_titular |
| DELETE | `/clinic/consultation-templates/:id` | Eliminar plantilla personalizada (si no está en uso) | medico_titular |
| POST | `/clinic/consultation-templates/:id/activate` | Activar/desactivar plantilla para el consultorio | medico_titular |
| GET | `/specialties/:id/base-templates` | Listar plantillas base del sistema para una especialidad | medico_titular |

---

## 10. Seguridad y Cumplimiento

## 10. Seguridad y Cumplimiento

### 10.1 Protección de Datos (Ley Venezolana)

| Medida | Implementación |
|--------|----------------|
| Consentimiento explícito | Campo `consent_data_processing` en registro de paciente |
| Cifrado en reposo | AES-256 para cédula, RIF, historial clínico, recetas |
| Cifrado en tránsito | TLS 1.3 en todas las comunicaciones |
| Auditoría | Tabla `audit_logs` con usuario, acción, IP, timestamp |
| Derecho de cancelación | Endpoint para solicitar eliminación/anónimización de datos |
| Mínimo privilegio | El asistente no ve notas clínicas sensibles |

### 10.2 Autenticación y Sesiones

- Access token: JWT corto (15 min).
- Refresh token: 7 días, cookie HttpOnly, Secure, SameSite=Strict.
- 2FA obligatorio para médico titular (TOTP o SMS).
- Bloqueo de cuenta tras 5 intentos fallidos.
- Rate limiting: 100 req/min por IP en endpoints públicos.

### 10.3 Firmas Digitales

- Consultas y recetas pueden firmarse digitalmente.
- Hash de firma en `digital_signature_hash`.
- Certificado digital venezolano (e-token) para facturas SENIAT.

---

## 11. Despliegue e Infraestructura

### 11.1 Entornos

| Entorno | Propósito | URL |
|---------|-----------|-----|
| Desarrollo | Desarrollo local | `localhost:3000` |
| Staging | Pruebas pre-producción | `staging.medical-system.test` |
| Producción | Uso real | `api.medical-system.ve` |

### 11.2 Stack de Despliegue

- Contenedores: Docker + Docker Compose (dev) / Kubernetes o ECS (prod).
- Servidor web: Nginx (reverse proxy, SSL/TLS).
- Base de datos: PostgreSQL 15.
- Cola y caché: Redis (BullMQ/Celery).
- Almacenamiento de archivos: S3 o MinIO para PDFs, XML, firmas.
- Copias de seguridad: diarias, cifradas, retenidas 90 días.

### 11.3 Variables de Entorno (.env.example)

```bash
# App
NODE_ENV=production
APP_URL=https://api.medical-system.ve
APP_PORT=3000

# Database
DATABASE_URL="postgresql://user:pass@localhost:5432/medical_vital?schema=public"
DB_TIMEZONE="America/Caracas"

# Moneda y impuestos
DEFAULT_CURRENCY="VES"              -- VES, USD, COP
SUPPORTED_CURRENCIES="VES,USD,COP"
DEFAULT_TAX_RATE="16.00"            -- Tasa de IVA por defecto (porcentaje)

# Auth
JWT_ACCESS_SECRET="..."
JWT_REFRESH_SECRET="..."
JWT_ACCESS_EXPIRES_IN="15m"
JWT_REFRESH_EXPIRES_IN="7d"
BCRYPT_SALT_ROUNDS=12

# Encryption
ENCRYPTION_KEY="..."  -- AES-256 key

# Email
SMTP_HOST="smtp.sendgrid.net"
SMTP_PORT=587
SMTP_USER="apikey"
SMTP_PASS="..."
EMAIL_FROM="noreply@medical-system.ve"

# WhatsApp Business
WHATSAPP_API_URL="https://graph.facebook.com/v18.0"
WHATSAPP_PHONE_NUMBER_ID="..."
WHATSAPP_ACCESS_TOKEN="..."
WHATSAPP_VERIFY_TOKEN="..."

# SENIAT
SENIAT_API_URL="https://seniat.gob.ve/webservices/..."
SENIAT_CERT_PATH="/etc/certs/medical-system.pem"
SENIAT_KEY_PATH="/etc/certs/medical-system.key"
SENIAT_ESTABLISHMENT_CODE="001"
SENIAT_POINT_OF_SALE="001"

# BCV Exchange Rate
BCV_API_URL="https://www.bcv.org.ve/..."

# Logging
LOG_LEVEL="info"
```

---

## 12. Criterios de Aceptación Técnica

| Categoría | Criterio |
|-----------|----------|
| Base de datos | Todas las migraciones ejecutan en PostgreSQL limpio sin errores |
| API | Todos los endpoints documentados en OpenAPI 3.0 |
| Autenticación | Endpoints protegidos rechazan token inválido con 401 |
| Validación | Cédula V/E y RIF validan formato venezolano |
| Personalización | Al cambiar especialidad en clinic_config, el formulario de consulta se adapta |
| Facturación | Factura generada tiene IVA según tasa configurada y total correcto en 2 decimales (VES, USD o COP) |
| SENIAT | Log de autorización guardado para cada intento de envío |
| WhatsApp | No se envía plantilla sin `consent_whatsapp = true` |
| Auditoría | Cada acceso a historial clínico genera entrada en `audit_logs` |
| Pruebas | Cobertura ≥ 80% en pacientes, citas, facturas y recetas |
| Rendimiento | Listado de citas < 500ms para 10,000 registros |

---

## 13. Riesgos Técnicos y Mitigaciones

| Riesgo | Mitigación |
|--------|------------|
| Cambio en resolución SENIAT | Capa de integración desacoplada; actualizar solo el servicio de XML/firma |
| Rechazo de plantillas WhatsApp | Correo como canal de respaldo |
| Volatilidad cambiaria | Almacenar tasas de conversión (`currency_rates`) por día; permitir pagos en VES, USD o COP |
| Fuga de datos de salud | Cifrado campo a campo, auditoría, principio de mínimo privilegio |
| Certificado digital vencido | Alerta 30 días antes de vencimiento |

---

## 14. Próximos Pasos

1. **Aprobar este diseño técnico** con el patrocinador.
2. **Validar normativa** con jurista venezolano (datos personales) y contador público (SENIAT).
3. **Definir la especialidad del consultorio** (ej. Cardiología, Pediatría, Ginecología).
4. **Crear repositorio** y configurar estructura de directorios.
5. **Ejecutar Fase 1 (MVP Core):** configuración del consultorio, migraciones, autenticación, pacientes, agenda básica.
6. **Usar `modern-web-guidance`** obligatoriamente antes de cada tarea de frontend.

---

*Fin del documento de diseño (enfoque Consultorio Especializado). Debe ser revisado y aprobado antes de iniciar la codificación de producción.*