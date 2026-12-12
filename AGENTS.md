# Instrucciones para Agentes de IA — Medical-System

> **Cambio de nombre de la aplicación (2026-12-12):**
> Esta aplicación cambió oficialmente su nombre de **Medical-Vital** (`medical-vital`) a **Medical-System** (`medical-system`).
> Cualquier asistente de IA (**OpenCode**, **Antigravity**, etc.) debe considerar **`Medical-System`** como el nombre vigente del proyecto.

## Convivencia con referencias históricas de `medical-vital`

Para no romper compatibilidad con contenedores, bases de datos y documentos ya existentes, se mantienen intencionalmente algunas referencias previas:

- **Base de datos PostgreSQL:** el nombre de la base de datos sigue siendo `medical_vital` (en `.env` y `postgresql-medical/config/pg_hba.conf`).
- **Usuario administrador semilla:** `admin@medical-vital.ve` (definido en `backend/migrations/003_seed_admin_user.sql`).
- **Tokens JWT:** `issuer: 'medical-vital'` y `audience: 'medical-vital-api'` en `backend/src/modules/auth/jwt.utils.ts`.
- **Documentos históricos de diseño/plan:** `docs/superpowers/specs/2026-12-09-medical-vital-design.md` y `docs/superpowers/plans/2026-12-09-medical-vital-implementation-plan.md` conservan su ruta original.

## Entorno de ejecución (Docker aislado)

- Todo el sistema corre aislado en contenedores Docker orquestados desde `./start-all.sh`, que invoca los scripts `start.sh` y `docker-compose.yml` de `postgresql-medical/`, `backend/` y `frontend/`.
- No asumir Node.js ni PostgreSQL instalados localmente en el host; compilar y ejecutar pruebas del backend dentro del contenedor correspondiente.
- **Frontend:** nginx corre como UID 101 y escribe en el bind-mount `frontend/nginx/logs/`. Los permisos se gestionan con ACLs (`frontend/start.sh` las aplica solo); ver `docs/operacion/permisos-logs-frontend.md`. No usar `chmod 777` ni `chown 101` como atajo.

## Seguimiento de tareas y metodología

- **Seguimiento compartido:** al completar una tarea, actualizar `progress.md` (`Task X.Y: complete`) y sincronizar las tablas de `README.md` (`Features Implementados` y `Roadmap`).
- **Metodología obligatoria:** TDD (RED → GREEN → REFACTOR) y principios SOLID por capas (`routes` → `controller` → `service` → `repository` → DB).
