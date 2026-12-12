# ============================================================================
# Dockerfile — PostgreSQL para Medical-System
# Ejecuta como el usuario postgres (UID 70 en Alpine), nunca como root
# ============================================================================

FROM postgres:16-alpine

# Metadatos
LABEL maintainer="admin@medical-vital.ve"
LABEL description="PostgreSQL 16 hardened para plataforma médica venezolana"
LABEL version="1.0.0"

# Instalar herramientas necesarias
RUN apk update && apk add --no-cache \
    curl \
    tzdata \
    ca-certificates \
    && rm -rf /var/cache/apk/* \
    && update-ca-certificates

# Copiar configuración personalizada de PostgreSQL
COPY config/postgresql.conf /etc/postgresql/postgresql.conf
COPY config/pg_hba.conf /etc/postgresql/pg_hba.conf

# Cambiar propietario de los archivos de configuración
RUN chown -R postgres:postgres /etc/postgresql/ \
    && chmod 644 /etc/postgresql/postgresql.conf \
    && chmod 644 /etc/postgresql/pg_hba.conf

# Puerto expuesto
EXPOSE 5432

# Healthcheck
HEALTHCHECK --interval=30s --timeout=10s --start-period=30s --retries=3 \
    CMD pg_isready -U "$POSTGRES_USER" -d "$POSTGRES_DB" || exit 1

# Ejecutar como el usuario postgres (UID/GID 70 en postgres:16-alpine)
USER postgres

# Comando por defecto: iniciar PostgreSQL con configuración personalizada
CMD ["postgres", "-c", "config_file=/etc/postgresql/postgresql.conf"]