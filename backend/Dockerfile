# ============================================================================
# Dockerfile — Backend Medical-System
# Node.js 26 Alpine (LTS) con TypeScript (ts-node para desarrollo rápido)
# ============================================================================
FROM node:26-alpine

# Metadatos
LABEL maintainer="admin@medical-vital.ve"
LABEL description="Backend API para Consultorio Médico Especializado (Venezuela)"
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

# Instalar dependencias (incluyendo dev para ts-node)
RUN npm ci --no-audit --no-fund && npm cache clean --force

# Copiar código fuente
COPY . .

# El contenedor corre como UID 1000 (ver docker-compose.yml); /app debe ser
# escribible por ese usuario para npm install/build, coverage de Jest, etc.
RUN chown -R node:node /app

# Exponer puerto
EXPOSE 3000

# Variable de entorno por defecto
ENV NODE_ENV=production

# Comando de inicio usando ts-node para evitar problemas de compilación TS.
# Se invoca node directamente (sin npx/npm) para que Docker envíe SIGTERM al
# proceso real y no aparezca "npm error signal SIGTERM" en los logs al parar.
CMD ["node", "node_modules/ts-node/dist/bin.js", "--transpile-only", "src/index.ts"]