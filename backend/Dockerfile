# ============================================================================
# Dockerfile — Backend Medical-Vital
// Node.js 20 Alpine con TypeScript
// ============================================================================
FROM node:20-alpine

# Metadatos
LABEL maintainer="admin@medical-vital.ve"
LABEL description="Backend API para Consultorio Médico Especializado (Venezuela)"
LABEL version="1.0.0"

# Instalar herramientas de sistema necesarias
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
RUN npm ci --only=production && npm cache clean --force

# Copiar código fuente
COPY . .

# Construir TypeScript
RUN npm run build

# Exponer puerto
EXPOSE 3000

# Variable de entorno por defecto
ENV NODE_ENV=production

# Comando de inicio
CMD ["npm", "start"]