/**
 * Punto de entrada de la aplicación Medical-System Backend
 * Inicializa el servidor Express, la conexión a PostgreSQL y los módulos
 */

import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { Pool } from 'pg';
import { config } from './config';
import authRoutes from './modules/auth/auth.routes';
import clinicRoutes from './modules/clinic/clinic.routes';
import { ClinicConfigRepository } from './modules/clinic/clinic.repository';
import { ClinicConfigService } from './modules/clinic/clinic.service';
import {
  specialtyRoutes,
  clinicSpecialtyRoutes,
} from './modules/specialties/specialties.routes';
import { SpecialtyRepository } from './modules/specialties/specialties.repository';
import { SpecialtyService } from './modules/specialties/specialties.service';
import {
  baseTemplateRoutes,
  clinicBaseTemplateRoutes,
} from './modules/specialty-templates/specialty-templates.routes';
import { SpecialtyTemplateRepository } from './modules/specialty-templates/specialty-templates.repository';
import { SpecialtyTemplateService } from './modules/specialty-templates/specialty-templates.service';
import clinicTemplateRoutes from './modules/clinic-templates/clinic-templates.routes';
import { ClinicTemplateRepository } from './modules/clinic-templates/clinic-templates.repository';
import { ClinicTemplateService } from './modules/clinic-templates/clinic-templates.service';
import icd10Routes from './modules/icd10/icd10.routes';
import { Icd10Repository } from './modules/icd10/icd10.repository';
import { Icd10Service } from './modules/icd10/icd10.service';
import medicationsRoutes from './modules/medications/medications.routes';
import { MedicationRepository } from './modules/medications/medications.repository';
import taxRatesRoutes from './modules/tax-rates/tax-rates.routes';
import { TaxRateRepository } from './modules/tax-rates/tax-rates.repository';
import { TaxRateService } from './modules/tax-rates/tax-rates.service';
import medicalServicesRoutes from './modules/medical-services/medical-services.routes';
import { MedicalServiceRepository } from './modules/medical-services/medical-services.repository';
import { MedicalServiceService } from './modules/medical-services/medical-services.service';
import currencyRatesRoutes from './modules/currency-rates/currency-rates.routes';
import { CurrencyRateRepository } from './modules/currency-rates/currency-rates.repository';
import { CurrencyRateService } from './modules/currency-rates/currency-rates.service';
import reminderTemplatesRoutes from './modules/reminder-templates/reminder-templates.routes';
import { ReminderTemplateRepository } from './modules/reminder-templates/reminder-templates.repository';
import { ReminderTemplateService } from './modules/reminder-templates/reminder-templates.service';
import { MedicationService } from './modules/medications/medications.service';

import prescriptionTypesRoutes from './modules/prescription-types/prescription-types.routes';
import { PrescriptionTypeRepository } from './modules/prescription-types/prescription-types.repository';
import { PrescriptionTypeService } from './modules/prescription-types/prescription-types.service';

import prescriptionsRoutes from './modules/prescriptions/prescriptions.routes';
import { PrescriptionRepository } from './modules/prescriptions/prescriptions.repository';
import { PrescriptionService } from './modules/prescriptions/prescriptions.service';
import patientRoutes from './modules/patients/patients.routes';
import { PatientRepository } from './modules/patients/patients.repository';
import { PatientService } from './modules/patients/patients.service';
import appointmentRoutes from './modules/appointments/appointments.routes';
import { AppointmentRepository } from './modules/appointments/appointments.repository';
import { AppointmentService } from './modules/appointments/appointments.service';
import { AppointmentReminderService } from './modules/appointments/appointment-reminders.service';
import consultationRoutes from './modules/consultations/consultations.routes';
import { ConsultationRepository } from './modules/consultations/consultations.repository';
import { ConsultationService } from './modules/consultations/consultations.service';
import invoiceRoutes from './modules/invoices/invoices.routes';
import invoiceSeriesRoutes from './modules/invoices/invoice-series.routes';
import { InvoiceRepository } from './modules/invoices/invoices.repository';
import { InvoiceService } from './modules/invoices/invoices.service';
import { InvoiceXmlService } from './modules/invoices/invoices.xml.service';
import { InvoiceXmlSignatureService } from './modules/invoices/invoices.xml-signature.service';
import { ReportsRepository } from './modules/reports/reports.repository';
import { ReportsService } from './modules/reports/reports.service';
import { SeniatHttpClient, MockSeniatClient, ISeniatClient } from './modules/invoices/seniat.client';
import { SeniatSubmissionService } from './modules/invoices/seniat-submission.service';
import { SeniatAuthorizationLogRepository } from './modules/invoices/seniat-authorization-log.repository';
import { SeniatTraceabilityService } from './modules/invoices/seniat-traceability.service';
import { InvoiceSeriesRepository } from './modules/invoices/invoice-series.repository';
import { InvoiceSeriesService } from './modules/invoices/invoice-series.service';
import notificationRoutes from './modules/notifications/notifications.routes';
import { NotificationRepository } from './modules/notifications/notifications.repository';
import { NotificationService } from './modules/notifications/notifications.service';
import { MockEmailProvider } from './modules/notifications/notifications.service';
import adminRoutes from './modules/admin/admin.routes';
import { AdminRepository } from './modules/admin/admin.repository';
import { AdminService } from './modules/admin/admin.service';
import whatsappRoutes from './modules/whatsapp/whatsapp.routes';
import { WhatsAppConfigRepository } from './modules/whatsapp/whatsapp.repository';
import { WhatsAppService } from './modules/whatsapp/whatsapp.service';
import patientPortalRoutes from './modules/patient-portal/patient-portal.routes';
import { PatientPortalRepository } from './modules/patient-portal/patient-portal.repository';
import { PatientPortalService } from './modules/patient-portal/patient-portal.service';
import { recordAudit } from './modules/admin/audit.helper';

// Crear aplicación Express
const app = express();

// --- Conexión a PostgreSQL ---
// Usamos un Pool para conexiones eficientes y un Client para operaciones simples
const pool = new Pool({
  host: config.postgresHost,
  port: config.postgresPort,
  database: config.postgresDb,
  user: config.postgresUser,
  password: config.postgresPassword,
  max: 20,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 2000,
});

// Verificar conexión al iniciar
pool
  .connect()
  .then((client) => {
    console.log('✅ Conectado a PostgreSQL');
    client.release();
  })
  .catch((err) => {
    console.error('❌ Error conectando a PostgreSQL:', err.message);
  });

// Exponer el pool y la configuración JWT en app.locals para los controladores
app.locals.dbClient = pool;
app.locals.jwtConfig = {
  accessSecret: config.jwtAccessSecret,
  refreshSecret: config.jwtRefreshSecret,
  accessExpiresIn: config.jwtAccessExpiresIn,
  refreshExpiresIn: config.jwtRefreshExpiresIn,
};

// --- Inyección de dependencias: Módulo Clinic ---
// Principio DIP: El servicio depende de la interfaz IClinicConfigRepository,
// no de la implementación concreta ClinicConfigRepository.
const clinicRepository = new ClinicConfigRepository(pool);
const clinicService = new ClinicConfigService(clinicRepository);
app.locals.clinicService = clinicService;

// --- Inyección de dependencias: Módulo Patients ---
// Principio DIP: El servicio depende de la interfaz IPatientRepository,
// no de la implementación concreta PatientRepository.
const patientRepository = new PatientRepository(pool);
const patientService = new PatientService(patientRepository);
app.locals.patientService = patientService;

// --- Inyección de dependencias: Módulo Appointments ---
// Principio DIP: El servicio depende de la interfaz IAppointmentRepository,
// no de la implementación concreta AppointmentRepository.
const appointmentRepository = new AppointmentRepository(pool);
const appointmentService = new AppointmentService(appointmentRepository);
app.locals.appointmentService = appointmentService;

// --- Inyección de dependencias: Módulo Consultations ---
// Principio DIP: El servicio depende de la interfaz IConsultationRepository,
// no de la implementación concreta ConsultationRepository.
const consultationRepository = new ConsultationRepository(pool);
const consultationService = new ConsultationService(consultationRepository);
app.locals.consultationService = consultationService;

// --- Inyección de dependencias: Módulo Medical Services ---
const medicalServiceRepository = new MedicalServiceRepository(pool);
const medicalServiceService = new MedicalServiceService(medicalServiceRepository);
app.locals.medicalServiceService = medicalServiceService;

// --- Inyección de dependencias: Tasas de cambio configurables ---
const currencyRateRepository = new CurrencyRateRepository(pool);
const currencyRateService = new CurrencyRateService(currencyRateRepository);
app.locals.currencyRateService = currencyRateService;

// --- Inyección de dependencias: Módulo Invoices ---
// Principio DIP: El servicio depende de la interfaz IInvoiceRepository,
// no de la implementación concreta InvoiceRepository.
const invoiceSeriesRepository = new InvoiceSeriesRepository(pool);
const invoiceSeriesService = new InvoiceSeriesService(invoiceSeriesRepository);
app.locals.invoiceSeriesService = invoiceSeriesService;

const invoiceRepository = new InvoiceRepository(pool);
const invoiceService = new InvoiceService(invoiceRepository, medicalServiceRepository);
app.locals.invoiceService = invoiceService;
const invoiceXmlService = new InvoiceXmlService();
app.locals.invoiceXmlService = invoiceXmlService;
const invoiceXmlSignatureService = new InvoiceXmlSignatureService({
  certPath: config.seniatCertPath,
  keyPath: config.seniatKeyPath,
});
app.locals.invoiceXmlSignatureService = invoiceXmlSignatureService;
const seniatClient: ISeniatClient = config.seniatClientMode === 'http'
  ? new SeniatHttpClient({ url: config.seniatApiUrl })
  : new MockSeniatClient();
const seniatAuthorizationLogRepository = new SeniatAuthorizationLogRepository(pool);
app.locals.seniatAuthorizationLogRepository = seniatAuthorizationLogRepository;
const seniatSubmissionService = new SeniatSubmissionService(
  invoiceService,
  invoiceXmlService,
  invoiceXmlSignatureService,
  seniatClient,
  (entry) => seniatAuthorizationLogRepository.create(entry)
);
app.locals.seniatSubmissionService = seniatSubmissionService;
const seniatTraceabilityService = new SeniatTraceabilityService(seniatAuthorizationLogRepository);
app.locals.seniatTraceabilityService = seniatTraceabilityService;

// --- Inyección de dependencias: Módulo Specialties (Task 2.1) ---
// Principio DIP: el servicio depende de ISpecialtyRepository, no de la implementación concreta.
const specialtyRepository = new SpecialtyRepository(pool);
const specialtyService = new SpecialtyService(specialtyRepository);

// --- Inyección de dependencias: Plantillas de recordatorio por especialidad ---
const reminderTemplateRepository = new ReminderTemplateRepository(pool);
const reminderTemplateService = new ReminderTemplateService(
  reminderTemplateRepository,
  specialtyRepository
);
app.locals.reminderTemplateService = reminderTemplateService;
app.locals.specialtyService = specialtyService;

// --- Inyección de dependencias: Plantillas base (Task 2.2) ---
const specialtyTemplateRepository = new SpecialtyTemplateRepository(pool);
const specialtyTemplateService = new SpecialtyTemplateService(specialtyTemplateRepository);
app.locals.specialtyTemplateService = specialtyTemplateService;

// --- Inyección de dependencias: Plantillas del consultorio (Task 2.3) ---
const clinicTemplateRepository = new ClinicTemplateRepository(pool);
const clinicTemplateService = new ClinicTemplateService(clinicTemplateRepository);
app.locals.clinicTemplateService = clinicTemplateService;

// --- Inyección de dependencias: Módulo ICD-10 ---
const icd10Repository = new Icd10Repository(pool);
const icd10Service = new Icd10Service(icd10Repository);
app.locals.icd10Service = icd10Service;

// --- Inyección de dependencias: Módulo Medications ---
const medicationRepository = new MedicationRepository(pool);
const medicationService = new MedicationService(medicationRepository);
app.locals.medicationService = medicationService;

// --- Inyección de dependencias: Módulo Tax Rates (IVA/ISLR) ---
const taxRateRepository = new TaxRateRepository(pool);
const taxRateService = new TaxRateService(taxRateRepository);
app.locals.taxRateService = taxRateService;

// --- Inyección de dependencias: Módulo Prescription Types ---
const prescriptionTypeRepository = new PrescriptionTypeRepository(pool);
const prescriptionTypeService = new PrescriptionTypeService(prescriptionTypeRepository);
app.locals.prescriptionTypeService = prescriptionTypeService;

// --- Inyección de dependencias: Módulo Prescriptions ---
const prescriptionRepository = new PrescriptionRepository(pool);
const prescriptionService = new PrescriptionService(
  prescriptionRepository,
  medicationRepository,
  prescriptionTypeRepository,
  patientRepository
);
app.locals.prescriptionService = prescriptionService;

// --- Inyección de dependencias: Módulo Notifications ---
// Principio DIP: El servicio depende de la interfaz INotificationRepository,
// no de la implementación concreta NotificationRepository.
const notificationRepository = new NotificationRepository(pool);
const emailProvider = new MockEmailProvider();
const notificationService = new NotificationService(notificationRepository, emailProvider);
app.locals.notificationService = notificationService;

// --- Inyección de dependencias: Módulo Admin ---
// Principio DIP: El servicio depende de la interfaz IAdminRepository,
// no de la implementación concreta AdminRepository.
const adminRepository = new AdminRepository(pool);
const adminService = new AdminService(adminRepository);
app.locals.adminService = adminService;

// --- Inyección de dependencias: Módulo Reports (Task 4.8) ---
const reportsRepository = new ReportsRepository(pool);
const reportsService = new ReportsService(reportsRepository);
app.locals.reportsService = reportsService;

// Obtener RIF del consultorio para usar en facturas
let clinicRif = '';
pool
  .query('SELECT rif FROM clinic_config WHERE is_active = TRUE LIMIT 1')
  .then((result) => {
    if (result.rows.length > 0) {
      clinicRif = result.rows[0].rif;
      app.locals.clinicRif = clinicRif;
      console.log(`✅ RIF del consultorio cargado: ${clinicRif}`);
    } else {
      console.log('⚠️  No se encontró configuración de consultorio activa');
    }
  })
  .catch((err) => {
    console.error('❌ Error cargando RIF del consultorio:', err.message);
  });

// Middleware de seguridad
app.use(helmet());
app.use(cors({
  origin: config.appUrl,
  credentials: true,
}));

// Middleware para parsear JSON
app.use(express.json({
  limit: '10mb',
  // Conservar el cuerpo crudo para validar la firma HMAC de webhooks (Meta)
  verify: (req, _res, buf) => {
    (req as any).rawBody = buf.toString('utf8');
  },
}));
app.use(express.urlencoded({ extended: true }));

// Ruta de salud
app.get('/health', (_req, res) => {
  res.json({
    status: 'ok',
    service: 'medical-system-backend',
    version: '1.0.0',
    timestamp: new Date().toISOString(),
    environment: config.nodeEnv,
  });
});

// Montar rutas de autenticación
app.use('/api/v1/auth', authRoutes);

// Montar rutas de configuración del consultorio
app.use('/api/v1/clinic', clinicRoutes);

// Montar catálogo de especialidades (también disponible como /api/v1/clinic/specialties)
app.use('/api/v1/specialties', specialtyRoutes);
app.use('/api/v1/clinic', clinicSpecialtyRoutes);

// Plantillas BASE del sistema por especialidad (solo lectura)
app.use('/api/v1/specialties', baseTemplateRoutes);
app.use('/api/v1/clinic/specialties', clinicBaseTemplateRoutes);

// Plantilla de consulta personalizable del consultorio (Task 2.3)
app.use('/api/v1/clinic', clinicTemplateRoutes);

// Rutas de CIE-10
app.use('/api/v1/icd10', icd10Routes);

// Rutas de medicamentos
app.use('/api/v1/medications', medicationsRoutes);

// Catálogo de tasas tributarias (IVA/ISLR) y servicios médicos
app.use('/api/v1/tax-rates', taxRatesRoutes);
app.use('/api/v1/medical-services', medicalServicesRoutes);
app.use('/api/v1/currency-rates', currencyRatesRoutes);
app.use('/api/v1/reminder-templates', reminderTemplatesRoutes);

// Rutas de tipos de receta
app.use('/api/v1/prescription-types', prescriptionTypesRoutes);

// Rutas de recetas
app.use('/api/v1/prescriptions', prescriptionsRoutes);

// Montar rutas de pacientes
app.use('/api/v1/patients', patientRoutes);

// Montar rutas de citas
app.use('/api/v1/appointments', appointmentRoutes);

// Montar rutas de consultas clínicas
app.use('/api/v1/consultations', consultationRoutes);

// Montar rutas de facturación
app.use('/api/v1/invoices/series', invoiceSeriesRoutes);
app.use('/api/v1/invoices', invoiceRoutes);

// --- Inyección de dependencias: WhatsApp Business API (Task 5.1) ---
const whatsappConfigRepository = new WhatsAppConfigRepository(pool);
const whatsappService = new WhatsAppService(
  whatsappConfigRepository,
  notificationRepository,
  patientRepository
);
app.locals.whatsappService = whatsappService;

// --- Inyección de dependencias: Recordatorios automáticos de citas (Task 5.3) ---
const appointmentReminderService = new AppointmentReminderService(
  pool,
  reminderTemplateService,
  whatsappService
);
app.locals.appointmentReminderService = appointmentReminderService;

// Montar rutas de WhatsApp Business (incluye webhooks públicos de Meta)
app.use('/api/v1/whatsapp', whatsappRoutes);

// Montar rutas de notificaciones
app.use('/api/v1/notifications', notificationRoutes);

// --- Inyección de dependencias: Portal del paciente (Task 5.5) ---
const patientPortalRepository = new PatientPortalRepository(pool);
const patientPortalService = new PatientPortalService(patientPortalRepository, {
  secret: config.jwtAccessSecret,
  audit: (event) => recordAudit({ app: { locals: app.locals } } as any, event),
});
app.locals.patientPortalService = patientPortalService;

// Montar rutas del portal del paciente
app.use('/api/v1/patient-portal', patientPortalRoutes);

// Montar rutas de administración
app.use('/api/v1/admin', adminRoutes);

// Ruta base de la API
app.get('/api/v1', (_req, res) => {
  res.json({
    name: 'Medical-System API',
    version: '1.0.0',
    description: 'Consultorio Médico Especializado - Venezuela',
    endpoints: {
      health: '/health',
      auth: '/api/v1/auth',
      patients: '/api/v1/patients',
      patientPortal: '/api/v1/patient-portal',
      appointments: '/api/v1/appointments',
      consultations: '/api/v1/consultations',
      prescriptions: '/api/v1/prescriptions',
      invoices: '/api/v1/invoices',
      notifications: '/api/v1/notifications',
      admin: '/api/v1/admin',
      clinic: '/api/v1/clinic',
      specialties: '/api/v1/specialties',
    },
  });
});

// Middleware de manejo de errores (básico)
app.use((err: any, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  console.error(err);
  const status = err.statusCode || 500;
  res.status(status).json({
    error: err.message || 'Error interno del servidor',
    ...(config.nodeEnv === 'development' && { stack: err.stack }),
  });
});

// Manejo de rutas no encontradas
app.use((_req, res) => {
  res.status(404).json({ error: 'Ruta no encontrada' });
});

// Iniciar servidor
const server = app.listen(config.port, () => {
  console.log(`🚀 Medical-System Backend iniciado`);
  console.log(`   Entorno: ${config.nodeEnv}`);
  console.log(`   Puerto: ${config.port}`);
  console.log(`   URL: ${config.appUrl}`);
  console.log(`   Base de datos: ${config.postgresHost}:${config.postgresPort}/${config.postgresDb}`);
  console.log(`   Zona horaria: ${config.timezone}`);

  // Task 5.3: recordatorios automáticos 48h/24h/día de cita.
  // Se ejecuta al iniciar y luego cada intervalo configurable (default 15 min).
  const intervalMinutes = Math.max(1, Number(process.env.APPOINTMENT_REMINDER_INTERVAL_MINUTES || 15));
  const runReminders = async () => {
    try {
      const result = await appointmentReminderService.runDueReminders(new Date());
      if (result.sent > 0 || result.failed > 0) {
        console.log(`[reminders] scanned=${result.scanned} sent=${result.sent} skipped=${result.skipped} failed=${result.failed}`);
      }
    } catch (error: any) {
      console.error('[reminders] Error ejecutando recordatorios automáticos:', error?.message || error);
    }
  };

  void runReminders();
  setInterval(runReminders, intervalMinutes * 60 * 1000).unref();
});

export default server;
export { pool };