# ============================================================================
# Dockerfile — PostgreSQL para Medical-Vital (Consultorio Especializado)
# Imagen base: PostgreSQL 16 Alpine (estabile, parches de seguridad incluidos)
# ============================================================================
FROM postgres:16-alpine

# Metadatos de la imagen
LABEL maintainer="admin@medical-vital.ve"
LABEL description="PostgreSQL 16 hardened para plataforma médica venezolana"
LABEL version="1.0.0"

# Variables de entorno por defecto (se sobrescriben con .env)
ENV POSTGRES_DB=medical_vital
ENV POSTGRES_USER=medical_admin
ENV PGDATA=/var/lib/postgresql/data/pgdata

# Instalar parches de seguridad y herramientas de mantenimiento
# (Alpine ya incluye parches de seguridad en las imágenes oficiales de postgres)
RUN apk update && apk add --no-cache \
    curl \
    tzdata \
    ca-certificates \
    && rm -rf /var/cache/apk/* \
    && update-ca-certificates

# Copiar configuración personalizada de PostgreSQL
COPY config/postgresql.conf /etc/postgresql/postgresql.conf
COPY config/pg_hba.conf /etc/postgresql/pg_hba.conf

# Copiar scripts de inicialización (se ejecutan en el primer arranque)
COPY init/ /docker-entrypoint-initdb.d/

# Cambiar propietario de los archivos de configuración
RUN chown -R postgres:postgres /etc/postgresql/ \
    && chmod 644 /etc/postgresql/postgresql.conf \
    && chmod 644 /etc/postgresql/pg_hba.conf

# Puerto expuesto
EXPOSE 5432

# Salud del contenedor
HEALTHCHECK --interval=30s --timeout=10s --start-period=30s --retries=3 \
    CMD pg_isready -U "$POSTGRES_USER" -d "$POSTGRES_DB" || exit 1

# Ejecutar como usuario postgres (no root)
USER postgres

# Comando por defecto: iniciar PostgreSQL con configuración personalizada
CMD ["postgres", "-c", "config_file=/etc/postgresql/postgresql.conf"]