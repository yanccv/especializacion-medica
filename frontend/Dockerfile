# ============================================================================
# Dockerfile — Frontend Medical-Vital
// Aplicación React + TypeScript + Tailwind CSS
// Build multi-stage: etapa de construcción con Node, etapa de runtime con Nginx
// ============================================================================

# ---- Etapa de construcción ----
FROM node:20-alpine AS builder

# Metadatos
LABEL maintainer="admin@medical-vital.ve"
LABEL description="Frontend Medical-Vital - Build stage"
LABEL version="1.0.0"

# Instalar herramientas necesarias
RUN apk add --no-cache \
    python3 \
    make \
    g++ \
    && rm -rf /var/cache/apk/*

# Directorio de trabajo
WORKDIR /app

# Copiar archivos de dependencias primero (capa de caché de Docker)
COPY package.json package-lock.json* ./

# Instalar dependencias
RUN npm ci

# Copiar código fuente
COPY . .

# Construir aplicación para producción
RUN npm run build

# ---- Etapa de runtime ----
FROM nginx:1.25-alpine AS runner

# Metadatos
LABEL maintainer="admin@medical-vital.ve"
LABEL description="Frontend Medical-Vital - Runtime stage"
LABEL version="1.0.0"

# Instalar herramientas necesarias
RUN apk add --no-cache \
    curl \
    && rm -rf /var/cache/apk/*

# Copiar archivos buildados desde la etapa de builder
COPY --from=builder /app/dist /usr/share/nginx/html

# Copiar configuración personalizada de Nginx
COPY nginx.conf /etc/nginx/conf.d/default.conf

# Cambiar propietario de los archivos
RUN chown -R nginx:nginx /usr/share/nginx/html \
    && chmod -R 755 /usr/share/nginx/html

# Puerto expuesto
EXPOSE 80

# Healthcheck
HEALTHCHECK --interval=30s --timeout=10s --start-period=10s --retries=3 \
    CMD curl -f http://localhost:80/ || exit 1

# Ejecutar como usuario nginx (no root)
USER nginx

# Comando por defecto
CMD ["nginx", "-g", "daemon off;"]