# ============================================================================
# Dockerfile — Frontend Medical-System (React + Vite servido por Nginx)
# Build multi-etapa; el runtime corre como usuario no root (UID 101).
# ============================================================================

# ---------- Etapa 1: compilación ----------
FROM node:26-alpine AS build

WORKDIR /app

# Dependencias (capa cacheable)
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund

# Código fuente y build de producción
COPY . .
ARG VITE_API_URL=/api/v1
ENV VITE_API_URL=$VITE_API_URL
RUN npm run build

# ---------- Etapa 2: runtime ----------
FROM nginxinc/nginx-unprivileged:1.25-alpine

LABEL maintainer="admin@medical-vital.ve"
LABEL description="Frontend Medical-System - React/Vite servido por Nginx sin privilegios"
LABEL version="1.0.0"

COPY --from=build /app/dist /usr/share/nginx/html
COPY nginx/conf/default.conf /etc/nginx/conf.d/default.conf

EXPOSE 8080

HEALTHCHECK --interval=30s --timeout=10s --start-period=10s --retries=3 \
    CMD wget -q --spider http://127.0.0.1:8080/ || exit 1

CMD ["nginx", "-g", "daemon off;"]
