-- ============================================================================
-- Migración 001: Esquema inicial — Consultorio Médico Especializado (Venezuela)
-- Fecha: 9 de diciembre de 2026
-- Descripción: Esquema completo de base de datos para la plataforma médica
--              multidisciplinaria con enfoque en consultorio especializado,
--              personalización por especialidad, monedas múltiples (VES/USD/COP),
--              IVA configurable, roles y permisos personalizables, facturación
--              electrónica SENIAT y WhatsApp Business.
-- ============================================================================

-- Habilitar extensiones necesarias
CREATE EXTENSION IF NOT EXISTS "pgcrypto";
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ============================================================================
-- 1. TABLAS DE CATÁLOGO BASE
-- ============================================================================

-- Especialidades médicas (base del sistema)
CREATE TABLE specialties (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    code VARCHAR(10) UNIQUE NOT NULL, -- MG, PED, GYN, CAR, NUT, PSY, etc.
    name VARCHAR(100) NOT NULL,       -- Medicina General, Pediatría...
    description TEXT,
    handles_controlled_substances BOOLEAN DEFAULT FALSE,
    default_duration_min INTEGER DEFAULT 30,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Catálogo CIE-10 (diagnósticos)
CREATE TABLE icd10_codes (
    code VARCHAR(10) PRIMARY KEY,
    description VARCHAR(255) NOT NULL,
    chapter VARCHAR(100),
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Catálogo de medicamentos (registro sanitario MPPS)
CREATE TABLE medications (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    dcn VARCHAR(200) NOT NULL,                         -- Denominación Común Internacional
    brand_name VARCHAR(200),
    concentration VARCHAR(100),                        -- 500 mg, 5 ml, etc.
    pharmaceutical_form VARCHAR(100),                  -- tableta, jarabe, ampolla
    mpps_registration_number VARCHAR(50),              -- registro sanitario ante MPPS
    is_controlled BOOLEAN DEFAULT FALSE,               -- estupefaciente/psicotrópico
    controlled_schedule VARCHAR(20),                   -- si aplica control ONA/CONACUID
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Tipos de receta (común, estupefaciente, psicotrópico)
CREATE TABLE prescription_types (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(100) NOT NULL,                        -- Común, Estupefaciente, Psicotrópico
    code VARCHAR(20) UNIQUE NOT NULL,                  -- COMMON, NARCOTIC, PSYCHOTROPIC
    requires_special_form BOOLEAN DEFAULT FALSE,
    max_renewals INTEGER DEFAULT 0,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================================
-- 2. CONFIGURACIÓN DEL CONSULTORIO Y MONEDAS
-- ============================================================================

-- Configuración única del consultorio (una sola fila por consultorio)
CREATE TABLE clinic_config (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(200) NOT NULL,                        -- Nombre del consultorio
    rif VARCHAR(15) UNIQUE NOT NULL,                   -- RIF del consultorio (J-00000000-0)
    address TEXT NOT NULL,
    city VARCHAR(100),
    state VARCHAR(100),
    phone VARCHAR(30),
    whatsapp VARCHAR(30),                              -- +58XXXXXXXXXX
    email VARCHAR(255),
    specialty_id UUID REFERENCES specialties(id),      -- Especialidad configurada (una sola)
    specialty_config JSONB,                            -- Personalización: plantillas, CIE-10 frecuentes, tipos de receta
    consultation_fee NUMERIC(14,2) DEFAULT 0,          -- Arancel de consulta
    currency CHAR(3) DEFAULT 'VES',                    -- Moneda del arancel: VES, USD, COP
    tax_rate NUMERIC(5,2) DEFAULT 16.00,               -- Tasa de IVA configurable (porcentaje, ej. 16.00)
    mpps_registration VARCHAR(50),                     -- Registro MPPS
    license_number VARCHAR(50),                        -- Licencia Colegio de Médicos
    establishment_code VARCHAR(20),                    -- Código establecimiento SENIAT
    point_of_sale VARCHAR(20),                         -- Punto de emisión SENIAT
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Tasas de conversión entre monedas
CREATE TABLE currency_rates (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    from_currency CHAR(3) NOT NULL,                    -- VES, USD, COP
    to_currency CHAR(3) NOT NULL,                      -- VES, USD, COP
    rate NUMERIC(14,6) NOT NULL,                       -- Tasa de conversión
    effective_date DATE NOT NULL,                      -- Fecha desde la cual aplica la tasa
    source VARCHAR(50) DEFAULT 'BCV',                  -- Origen de la tasa (BCV, manual, etc.)
    created_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(from_currency, to_currency, effective_date)
);

-- ============================================================================
-- 3. ROLES Y PERMISOS PERSONALIZABLES
-- ============================================================================

-- Roles del sistema y personalizados
CREATE TABLE roles (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(50) UNIQUE NOT NULL,                  -- administrador, medico_titular, asistente, patient, o rol personalizado
    description TEXT,
    is_system BOOLEAN DEFAULT FALSE,                   -- true para roles del sistema (no eliminables)
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Permisos granulares por recurso y acción
CREATE TABLE permissions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(100) UNIQUE NOT NULL,                 -- users:read, users:write, appointments:write, invoices:send_seniat, etc.
    resource VARCHAR(50) NOT NULL,                     -- users, appointments, patients, invoices, prescriptions, clinic_config, reports, audit_logs, roles, permissions
    action VARCHAR(50) NOT NULL,                       -- read, write, delete, send, approve, export, assign_role, sign, send_email, send_whatsapp
    description TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Asociación muchos-a-muchos entre roles y permisos
CREATE TABLE role_permissions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    role_id UUID REFERENCES roles(id) ON DELETE CASCADE,
    permission_id UUID REFERENCES permissions(id) ON DELETE CASCADE,
    granted_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(role_id, permission_id)
);

-- ============================================================================
-- 4. USUARIOS
-- ============================================================================

CREATE TABLE users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    email VARCHAR(255) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    full_name VARCHAR(200) NOT NULL,
    cedula VARCHAR(20) NOT NULL,                       -- V-12345678
    rif VARCHAR(15) UNIQUE,                            -- RIF si es persona natural
    role_id UUID REFERENCES roles(id),                 -- Rol asignado (administrador, medico_titular, asistente, patient, o rol personalizado)
    clinic_config_id UUID REFERENCES clinic_config(id),
    license_number VARCHAR(50),                        -- Solo médico titular
    mpps_registration VARCHAR(50),                     -- Solo médico titular
    phone VARCHAR(30),
    whatsapp VARCHAR(30),
    address TEXT,
    time_zone VARCHAR(50) DEFAULT 'America/Caracas',
    is_active BOOLEAN DEFAULT TRUE,
    email_verified_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    deleted_at TIMESTAMPTZ                             -- soft delete
);

-- ============================================================================
-- 5. PACIENTES
-- ============================================================================

CREATE TABLE patients (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    cedula_type VARCHAR(1) NOT NULL DEFAULT 'V',       -- V, E
    cedula_number VARCHAR(12) NOT NULL,
    cedula VARCHAR(20) GENERATED ALWAYS AS (cedula_type || '-' || cedula_number) STORED,
    first_name VARCHAR(100) NOT NULL,
    last_name VARCHAR(100) NOT NULL,
    full_name VARCHAR(220) GENERATED ALWAYS AS (first_name || ' ' || last_name) STORED,
    birth_date DATE NOT NULL,
    gender VARCHAR(20),
    blood_type VARCHAR(5),
    phone VARCHAR(30),                                 -- fijo con código de área (0212, 0217...)
    whatsapp VARCHAR(30),                              -- +58XXXXXXXXXX
    email VARCHAR(255),
    address TEXT,
    state VARCHAR(100),                                -- estado venezolano
    city VARCHAR(100),                                 -- municipio/ciudad
    parish VARCHAR(100),                               -- parroquia
    ivss_number VARCHAR(20),                           -- seguro IVSS (opcional)
    emergency_contact_name VARCHAR(200),
    emergency_contact_phone VARCHAR(30),
    allergies TEXT,
    chronic_conditions TEXT,
    current_medications TEXT,
    consent_data_processing BOOLEAN DEFAULT FALSE,
    consent_marketing BOOLEAN DEFAULT FALSE,
    consent_whatsapp BOOLEAN DEFAULT FALSE,            -- opt-in para WhatsApp
    created_by UUID REFERENCES users(id),
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    deleted_at TIMESTAMPTZ,
    UNIQUE(cedula_type, cedula_number)
);

-- Consentimientos de pacientes (Ley de Protección de Datos Personales)
CREATE TABLE patient_consents (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    patient_id UUID REFERENCES patients(id) ON DELETE CASCADE,
    consent_type VARCHAR(50) NOT NULL,                 -- data_processing, whatsapp, telemedicine, e_prescription
    version VARCHAR(20) NOT NULL,
    granted BOOLEAN NOT NULL DEFAULT FALSE,
    granted_at TIMESTAMPTZ,
    revoked_at TIMESTAMPTZ,
    ip_address INET,
    user_agent TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================================
-- 6. CITAS Y AGENDA
-- ============================================================================

CREATE TABLE appointments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    patient_id UUID REFERENCES patients(id) ON DELETE CASCADE,
    doctor_id UUID REFERENCES users(id) ON DELETE CASCADE,
    specialty_id UUID REFERENCES specialties(id),
    appointment_date TIMESTAMPTZ NOT NULL,             -- zona horaria VET (UTC-4)
    duration_min INTEGER DEFAULT 30,
    type VARCHAR(50) DEFAULT 'first_visit',            -- first_visit, control, post_op, telemedicine, home_visit
    status VARCHAR(30) DEFAULT 'scheduled',            -- scheduled, confirmed, completed, cancelled_patient, cancelled_doctor, no_show
    reason TEXT,
    notes TEXT,
    price NUMERIC(14,2) DEFAULT 0,                     -- Monto de la cita
    currency CHAR(3) DEFAULT 'VES',                    -- Moneda: VES, USD, COP
    reminder_48h_sent BOOLEAN DEFAULT FALSE,
    reminder_24h_sent BOOLEAN DEFAULT FALSE,
    confirmation_sent BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    cancelled_at TIMESTAMPTZ,
    cancelled_reason TEXT
);

-- ============================================================================
-- 7. CONSULTAS CLÍNICAS (con plantilla personalizable)
-- ============================================================================

-- Plantillas BASE del sistema por especialidad (solo lectura para el médico)
CREATE TABLE specialty_templates (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    specialty_id UUID REFERENCES specialties(id),
    template_name VARCHAR(100),                        -- Consulta general, Control prenatal, Control cardiológico
    fields JSONB,                                      -- Campos base del formulario (antecedentes, examen físico, etc.)
    is_system BOOLEAN DEFAULT TRUE,                    -- Indica que es una plantilla base del sistema
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Plantilla PERSONALIZADA del consultorio (el médico puede editarla)
CREATE TABLE clinic_consultation_templates (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    clinic_config_id UUID REFERENCES clinic_config(id) ON DELETE CASCADE,
    specialty_id UUID REFERENCES specialties(id),
    base_template_id UUID REFERENCES specialty_templates(id), -- Plantilla base del sistema de la cual se derivó
    template_name VARCHAR(100) NOT NULL,               -- Nombre que le da el médico a su plantilla
    fields JSONB NOT NULL,                             -- Campos personalizados: [{id, name, label, type, required, options, order, visible}]
    is_active BOOLEAN DEFAULT TRUE,                    -- Plantilla activa actualmente para este consultorio
    created_by UUID REFERENCES users(id),              -- Médico que creó/personalizó la plantilla
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Historia clínica
CREATE TABLE consultations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    appointment_id UUID REFERENCES appointments(id) ON DELETE CASCADE,
    patient_id UUID REFERENCES patients(id) ON DELETE CASCADE,
    doctor_id UUID REFERENCES users(id) ON DELETE CASCADE,
    clinic_consultation_template_id UUID REFERENCES clinic_consultation_templates(id), -- Plantilla usada en esta consulta
    consultation_date TIMESTAMPTZ DEFAULT NOW(),
    chief_complaint TEXT,
    history_present_illness TEXT,
    past_medical_history TEXT,
    family_history TEXT,
    social_history TEXT,
    physical_exam TEXT,                                -- Examen físico según plantilla personalizada
    vital_signs JSONB,                                 -- {temperature, pulse, rr, bp_sys, bp_dia, weight, height, spo2, ...}
    custom_fields_values JSONB,                        -- Valores de los campos dinámicos personalizados: {campo_id: valor, ...}
    treatment_plan TEXT,
    follow_up_instructions TEXT,
    medical_leave_days INTEGER DEFAULT 0,
    medical_leave_start DATE,
    medical_leave_end DATE,
    signed BOOLEAN DEFAULT FALSE,
    signed_at TIMESTAMPTZ,
    digital_signature_hash TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Diagnósticos CIE-10 por consulta
CREATE TABLE consultation_diagnoses (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    consultation_id UUID REFERENCES consultations(id) ON DELETE CASCADE,
    icd10_code VARCHAR(10) REFERENCES icd10_codes(code),
    is_primary BOOLEAN DEFAULT FALSE,
    notes TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================================
-- 8. RECETAS MÉDICAS DIGITALES
-- ============================================================================

CREATE TABLE prescriptions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    consultation_id UUID REFERENCES consultations(id) ON DELETE CASCADE,
    patient_id UUID REFERENCES patients(id) ON DELETE CASCADE,
    doctor_id UUID REFERENCES users(id) ON DELETE CASCADE,
    prescription_type_id UUID REFERENCES prescription_types(id),
    prescription_number VARCHAR(50) UNIQUE,            -- numeración especial si es controlada
    issue_date TIMESTAMPTZ DEFAULT NOW(),
    valid_until DATE,
    renewal_count INTEGER DEFAULT 0,
    max_renewals INTEGER DEFAULT 0,
    diagnosis_summary TEXT,
    instructions TEXT,
    signed BOOLEAN DEFAULT FALSE,
    signed_at TIMESTAMPTZ,
    digital_signature_hash TEXT,
    sent_email BOOLEAN DEFAULT FALSE,
    sent_whatsapp BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE prescription_items (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    prescription_id UUID REFERENCES prescriptions(id) ON DELETE CASCADE,
    medication_id UUID REFERENCES medications(id),
    medication_name TEXT NOT NULL,                     -- snapshot por si se retira del catálogo
    dcn TEXT,
    dosage TEXT,                                       -- 1 tableta c/8 horas
    route VARCHAR(50),                                 -- oral, IV, IM, tópico
    frequency TEXT,
    duration_days INTEGER,
    quantity INTEGER,
    refills INTEGER DEFAULT 0,
    instructions TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================================
-- 9. FACTURACIÓN ELECTRÓNICA SENIAT
-- ============================================================================

-- Series de facturación por consultorio
CREATE TABLE invoice_series (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    clinic_config_id UUID REFERENCES clinic_config(id),
    series_code VARCHAR(10) NOT NULL,                  -- A, B, 001...
    establishment_code VARCHAR(20),                    -- código de establecimiento SENIAT
    point_of_sale VARCHAR(20),                         -- punto de emisión
    last_number INTEGER DEFAULT 0,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Facturas electrónicas
CREATE TABLE invoices (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    invoice_number VARCHAR(50) UNIQUE NOT NULL,        -- serie + número correlativo
    series_id UUID REFERENCES invoice_series(id),
    appointment_id UUID REFERENCES appointments(id),
    consultation_id UUID REFERENCES consultations(id),
    patient_id UUID REFERENCES patients(id),
    user_id UUID REFERENCES users(id),                 -- emisor
    rif_issuer VARCHAR(15) NOT NULL,                   -- RIF del consultorio
    rif_customer VARCHAR(15),                          -- RIF o cédula del paciente
    customer_name VARCHAR(200),
    customer_address TEXT,
    issue_date TIMESTAMPTZ DEFAULT NOW(),
    due_date TIMESTAMPTZ,
    subtotal NUMERIC(14,2) DEFAULT 0,
    tax_rate NUMERIC(5,2) DEFAULT 16.00,               -- Tasa de IVA aplicada (snapshot de clinic_config.tax_rate)
    tax_amount NUMERIC(14,2) DEFAULT 0,                -- IVA calculado
    retention_amount NUMERIC(14,2) DEFAULT 0,          -- retención ISLR
    total NUMERIC(14,2) DEFAULT 0,
    currency CHAR(3) DEFAULT 'VES',                    -- Moneda: VES, USD, COP
    exchange_rate NUMERIC(14,6),                       -- Tasa de conversión al momento de emitir (ej. VES→USD)
    payment_method VARCHAR(50),                        -- cash, transfer, mobile_payment, pos, usd_cash
    status VARCHAR(30) DEFAULT 'draft',                -- draft, sent_to_seniat, authorized, annulled, paid
    seniat_authorization_number VARCHAR(100),
    seniat_control_code VARCHAR(100),                  -- código de control SENIAT
    seniat_authorized_at TIMESTAMPTZ,
    seniat_response_xml TEXT,
    pdf_url TEXT,
    xml_url TEXT,
    qr_data TEXT,                                      -- datos para QR de verificación
    annulled_at TIMESTAMPTZ,
    annulled_reason TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Ítems de factura
CREATE TABLE invoice_items (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    invoice_id UUID REFERENCES invoices(id) ON DELETE CASCADE,
    description TEXT NOT NULL,
    quantity NUMERIC(10,2) DEFAULT 1,
    unit_price NUMERIC(14,2) DEFAULT 0,
    line_total NUMERIC(14,2) DEFAULT 0,
    tax_rate NUMERIC(5,2),                             -- Tasa de IVA aplicada en este ítem
    tax_amount NUMERIC(14,2) DEFAULT 0,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Líneas de impuestos (desglose de IVA e ISLR)
CREATE TABLE invoice_tax_lines (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    invoice_id UUID REFERENCES invoices(id) ON DELETE CASCADE,
    tax_type VARCHAR(20) NOT NULL,                     -- VAT, ISLR_WITHHOLDING
    rate NUMERIC(5,2),
    base_amount NUMERIC(14,2),
    amount NUMERIC(14,2),
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Pagos
CREATE TABLE payments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    invoice_id UUID REFERENCES invoices(id) ON DELETE CASCADE,
    amount NUMERIC(14,2) NOT NULL,
    currency CHAR(3) DEFAULT 'VES',
    method VARCHAR(50) NOT NULL,                       -- cash, transfer, mobile_payment, pos, usd_cash
    reference VARCHAR(100),                            -- ref. transferencia, pago móvil
    paid_at TIMESTAMPTZ DEFAULT NOW(),
    notes TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Log de autorizaciones SENIAT (trazabilidad tributaria)
CREATE TABLE seniat_authorization_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    invoice_id UUID REFERENCES invoices(id),
    request_xml TEXT,
    response_xml TEXT,
    status_code INTEGER,
    response_status VARCHAR(50),                       -- accepted, rejected, error
    authorization_number VARCHAR(100),
    control_code VARCHAR(100),
    error_message TEXT,
    requested_at TIMESTAMPTZ DEFAULT NOW(),
    authorized_at TIMESTAMPTZ
);

-- ============================================================================
-- 10. NOTIFICACIONES (WhatsApp Business, Correo, SMS)
-- ============================================================================

CREATE TABLE notification_templates (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(100) NOT NULL,
    channel VARCHAR(20) NOT NULL,                      -- whatsapp, email, sms
    whatsapp_template_name VARCHAR(100),               -- nombre de plantilla aprobada por Meta
    subject VARCHAR(200),
    body_template TEXT NOT NULL,                       -- con variables {{variable}}
    variables JSONB DEFAULT '[]',
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE notification_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    patient_id UUID REFERENCES patients(id),
    appointment_id UUID REFERENCES appointments(id),
    invoice_id UUID REFERENCES invoices(id),
    prescription_id UUID REFERENCES prescriptions(id),
    channel VARCHAR(20) NOT NULL,
    recipient VARCHAR(100) NOT NULL,                   -- +58XXXXXXXXXX o email
    template_id UUID REFERENCES notification_templates(id),
    subject VARCHAR(200),
    body TEXT,
    status VARCHAR(30) DEFAULT 'pending',              -- pending, sent, delivered, read, failed, bounced
    provider_message_id VARCHAR(100),
    provider_status VARCHAR(100),
    error_message TEXT,
    sent_at TIMESTAMPTZ,
    delivered_at TIMESTAMPTZ,
    read_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================================
-- 11. AUDITORÍA
-- ============================================================================

CREATE TABLE audit_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES users(id),
    action VARCHAR(100) NOT NULL,
    table_name VARCHAR(50),
    record_id UUID,
    old_values JSONB,
    new_values JSONB,
    ip_address INET,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================================
-- 12. ÍNDICES
-- ============================================================================

-- Pacientes
CREATE INDEX idx_patients_cedula ON patients(cedula);
CREATE INDEX idx_patients_full_name ON patients(full_name);
CREATE INDEX idx_patients_whatsapp ON patients(whatsapp);

-- Citas
CREATE INDEX idx_appointments_doctor_date ON appointments(doctor_id, appointment_date);
CREATE INDEX idx_appointments_patient ON appointments(patient_id);
CREATE INDEX idx_appointments_status ON appointments(status);
CREATE INDEX idx_appointments_specialty ON appointments(specialty_id);

-- Consultas
CREATE INDEX idx_consultations_patient ON consultations(patient_id);
CREATE INDEX idx_consultations_doctor_date ON consultations(doctor_id, consultation_date);
CREATE INDEX idx_consultations_appointment ON consultations(appointment_id);

-- Recetas
CREATE INDEX idx_prescriptions_patient ON prescriptions(patient_id);
CREATE INDEX idx_prescriptions_doctor_date ON prescriptions(doctor_id, issue_date);
CREATE INDEX idx_prescriptions_type ON prescriptions(prescription_type_id);

-- Facturas
CREATE INDEX idx_invoices_number ON invoices(invoice_number);
CREATE INDEX idx_invoices_patient ON invoices(patient_id);
CREATE INDEX idx_invoices_status_date ON invoices(status, issue_date);
CREATE INDEX idx_invoices_rif_customer ON invoices(rif_customer);
CREATE INDEX idx_invoices_series ON invoices(series_id);

-- Pagos
CREATE INDEX idx_payments_invoice ON payments(invoice_id);

-- Notificaciones
CREATE INDEX idx_notification_logs_recipient ON notification_logs(recipient, created_at);
CREATE INDEX idx_notification_logs_status ON notification_logs(status);

-- Auditoría
CREATE INDEX idx_audit_logs_user ON audit_logs(user_id, created_at);
CREATE INDEX idx_audit_logs_table_record ON audit_logs(table_name, record_id);

-- Usuarios
CREATE INDEX idx_users_email ON users(email);
CREATE INDEX idx_users_cedula ON users(cedula);
CREATE INDEX idx_users_role ON users(role_id);
CREATE INDEX idx_users_clinic ON users(clinic_config_id);

-- Roles y permisos
CREATE INDEX idx_role_permissions_role ON role_permissions(role_id);
CREATE INDEX idx_role_permissions_permission ON role_permissions(permission_id);

-- Monedas
CREATE INDEX idx_currency_rates_currencies ON currency_rates(from_currency, to_currency, effective_date);

-- ============================================================================
-- 13. COMENTARIOS DE TABLAS (documentación)
-- ============================================================================

COMMENT ON TABLE clinic_config IS 'Configuración única del consultorio: nombre, RIF, especialidad, moneda, tasa de IVA, datos SENIAT.';
COMMENT ON TABLE currency_rates IS 'Tasas de conversión entre monedas (VES, USD, COP) con fecha de vigencia.';
COMMENT ON TABLE roles IS 'Roles del sistema y personalizados. is_system=true para roles por defecto no eliminables.';
COMMENT ON TABLE permissions IS 'Permisos granulares definidos como recurso + acción.';
COMMENT ON TABLE role_permissions IS 'Asociación muchos-a-muchos entre roles y permisos.';
COMMENT ON TABLE specialty_templates IS 'Plantillas BASE del sistema por especialidad (solo lectura).';
COMMENT ON TABLE clinic_consultation_templates IS 'Plantilla PERSONALIZADA del consultorio. El médico puede agregar, quitar y reordenar campos.';
COMMENT ON COLUMN consultations.custom_fields_values IS 'Valores de campos dinámicos personalizados diligenciados por el médico.';
COMMENT ON COLUMN invoices.tax_rate IS 'Tasa de IVA aplicada al momento de emitir (snapshot para histórico).';
COMMENT ON COLUMN invoices.currency IS 'Moneda de la factura: VES, USD o COP.';
COMMENT ON COLUMN invoices.exchange_rate IS 'Tasa de conversión al momento de emitir la factura.';

-- ============================================================================
-- FIN DE MIGRACIÓN 001
-- ============================================================================