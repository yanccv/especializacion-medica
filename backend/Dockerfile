# ============================================================================
# Dockerfile — Backend Medical-System
# Node.js 20 Alpine con TypeScript (ts-node para desarrollo rápido)
# ============================================================================
FROM node:20-alpine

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
RUN npm install && npm cache clean --force

# Copiar código fuente
COPY . .

# Exponer puerto
EXPOSE 3000

# Variable de entorno por defecto
ENV NODE_ENV=production

# Comando de inicio usando ts-node para evitar problemas de compilación TS
CMD ["npx", "ts-node", "--transpile-only", "src/index.ts"]