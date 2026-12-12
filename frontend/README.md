# Medical-System Frontend

Frontend de la plataforma de gestión médica para consultorios especializados en Venezuela.

## Tecnologías

- **React 18** - Biblioteca de interfaces de usuario
- **TypeScript** - Tipado estático
- **Tailwind CSS** - Estilos utilitarios
- **Vite** - Herramienta de construcción y desarrollo
- **React Router DOM** - Enrutamiento
- **React Hook Form + Zod** - Formularios y validación
- **Axios** - Cliente HTTP
- **Lucide React** - Iconos

## Estructura del Proyecto

```
frontend/
├── src/
│   ├── components/
│   │   ├── ui/           # Componentes base (button, input, card, table, etc.)
│   │   └── ...
│   ├── pages/            # Páginas de la aplicación
│   │   ├── auth/         # Autenticación (login, registro)
│   │   ├── dashboard/    # Panel de control
│   │   ├── patients/     # Gestión de pacientes
│   │   ├── appointments/ # Agenda de citas
│   │   ├── consultations/# Consultas clínicas
│   │   ├── invoices/     # Facturación electrónica
│   │   ├── settings/     # Configuración y auditoría
│   │   └── patient-portal/# Portal del paciente
│   ├── services/         # Servicios de API
│   │   ├── api.ts        # Configuración de axios
│   │   ├── auth.service.ts
│   │   ├── patients.service.ts
│   │   ├── appointments.service.ts
│   │   ├── consultations.service.ts
│   │   ├── invoices.service.ts
│   │   └── notifications.service.ts
│   ├── hooks/            # Hooks personalizados
│   │   └── useAuth.ts
│   ├── lib/              # Utilidades
│   │   └── utils.ts
│   ├── types/            # Tipos TypeScript
│   │   └── index.ts
│   ├── App.tsx           # Componente principal con rutas
│   ├── main.tsx          # Punto de entrada
│   └── index.css         # Estilos base con Tailwind
├── index.html
├── vite.config.ts
├── tailwind.config.js
├── postcss.config.js
├── tsconfig.json
└── package.json
```

## Cómo Ejecutar

### Desarrollo Local

```bash
cd frontend

# Instalar dependencias
npm install

# Copiar variables de entorno
cp .env.example .env
# Editar .env con la URL del backend

# Iniciar servidor de desarrollo
npm run dev
```

La aplicación estará disponible en `http://localhost:5173`.

### Producción

```bash
cd frontend

# Construir para producción
npm run build

# Previsualizar build de producción
npm run preview
```

## Variables de Entorno

| Variable | Descripción | Ejemplo |
|----------|-------------|---------|
| `VITE_API_URL` | URL del backend API | `http://localhost:3000/api/v1` |
| `VITE_APP_NAME` | Nombre de la aplicación | `Medical-System` |
| `VITE_APP_VERSION` | Versión de la aplicación | `1.0.0` |

## Módulos Implementados

### Autenticación
- Login de usuarios con JWT
- Registro de nuevos usuarios
- Gestión de sesiones con tokens de acceso y actualización
- Protección de rutas

### Pacientes
- Listado con búsqueda y paginación
- Registro de nuevos pacientes con cédula V/E
- Consentimiento de datos personales (Ley de Protección de Datos)
- Historial médico básico

### Citas
- Agenda de citas médicas
- Creación, edición y cancelación de citas
- Validación de solapamiento de horarios
- Estados: programada, confirmada, completada, cancelada

### Consultas Clínicas
- Formulario dinámico de consulta
- Signos vitales (temperatura, pulso, presión arterial, etc.)
- Diagnósticos CIE-10
- Firma digital de consultas
- Reposo médico

### Facturación Electrónica
- Creación de facturas con cálculo automático de IVA
- Soporte para monedas: VES, USD, COP
- Autenticación ante SENIAT
- Registro de pagos
- Códigos de control y autorización

### Notificaciones
- Plantillas de notificación con variables {{variable}}
- Envío de correos electrónicos
- Logs de notificaciones con estado de entrega

### Administración del Sistema
- Gestión de usuarios y roles
- Configuración del sistema (clave-valor)
- Logs de auditoría con trazabilidad completa
- Estadísticas administrativas

## Principios de Desarrollo

- **TDD (Test-Driven Development)**: Pruebas escritas antes del código de producción
- **SOLID**: Principios de diseño orientado a objetos
- **API First**: El frontend consume exclusivamente la API REST del backend
- **Accesibilidad**: WCAG 2.1 AA para contraste, navegación por teclado, ARIA labels
- **Diseño Responsivo**: Mobile-first con Tailwind CSS

## Backend

El frontend consume la API del backend en `backend/`. Asegúrese de tener el backend ejecutándose antes de usar el frontend.

Ver: `../backend/README.md` para instrucciones del backend.