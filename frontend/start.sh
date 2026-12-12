#!/usr/bin/env bash
# ============================================================================
# start.sh — Gestión del contenedor Frontend Medical-System
# Uso: ./start.sh [comando]
# Comandos: start, stop, restart, status, logs, build, down, clean, help
# ============================================================================

set -euo pipefail

# Colores para salida
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
COMPOSE_FILE="${SCRIPT_DIR}/docker-compose.yml"
ENV_FILE="${SCRIPT_DIR}/.env"
LOGS_DIR="${SCRIPT_DIR}/nginx/logs"
# UID/GID del usuario nginx dentro de nginxinc/nginx-unprivileged
NGINX_UID=101
NGINX_GID=101

# Verificar que docker esté disponible
if ! command -v docker &> /dev/null; then
    echo -e "${RED}[ERROR] Docker no está instalado.${NC}"
    exit 1
fi

if ! docker compose version &> /dev/null && ! command -v docker-compose &> /dev/null; then
    echo -e "${RED}[ERROR] Docker Compose no está instalado.${NC}"
    exit 1
fi

# Verificar que el archivo .env existe
if [[ ! -f "${ENV_FILE}" ]]; then
    echo -e "${RED}[ERROR] Archivo .env no encontrado en ${ENV_FILE}${NC}"
    echo -e "${YELLOW}[INFO] Copia el archivo .env.example a .env y ajusta los valores.${NC}"
    echo -e "${YELLOW}[INFO]   cp .env.example .env${NC}"
    exit 1
fi

# Cargar variables de entorno
set -a
source "${ENV_FILE}"
set +a

# Función: mostrar ayuda
show_help() {
    echo -e "${BLUE}================================================================${NC}"
    echo -e "${BLUE}  Frontend Medical-System - Gestión de Contenedor${NC}"
    echo -e "${BLUE}================================================================${NC}"
    echo ""
    echo -e "Uso: ./start.sh [comando]"
    echo ""
    echo -e "Comandos disponibles:"
    echo -e "  ${GREEN}start${NC}    - Construye (si es necesario) e inicia el contenedor del frontend"
    echo -e "  ${GREEN}stop${NC}     - Detiene el contenedor sin eliminarlo"
    echo -e "  ${GREEN}restart${NC}  - Reinicia el contenedor"
    echo -e "  ${GREEN}status${NC}   - Muestra el estado del contenedor"
    echo -e "  ${GREEN}logs${NC}     - Muestra los logs en tiempo real (Ctrl+C para salir)"
    echo -e "  ${GREEN}build${NC}    - Construye la imagen desde el Dockerfile"
    echo -e "  ${GREEN}down${NC}     - Detiene y elimina el contenedor y red"
    echo -e "  ${GREEN}clean${NC}    - Elimina contenedor, red y volúmenes (¡BORRA DATOS!)"
    echo -e "  ${GREEN}help${NC}     - Muestra esta ayuda"
    echo ""
    echo -e "Ejemplos:"
    echo -e "  ./start.sh start"
    echo -e "  ./start.sh logs"
    echo -e "  ./start.sh restart"
    echo ""
}

# Función: verificar si el contenedor está corriendo
is_running() {
    [[ -n "$(docker compose -f "${COMPOSE_FILE}" ps -q --status running 2>/dev/null)" ]]
}

# Garantiza que el usuario local y el usuario nginx (UID 101) puedan escribir logs.
# Uso ACLs para no cambiar el propietario ni recurrir a chmod 777.
ensure_log_permissions() {
    mkdir -p "${LOGS_DIR}"
    if command -v setfacl &> /dev/null; then
        # ACL de acceso para archivos existentes
        setfacl -R -m "u:$(id -u):rwx" -m "u:${NGINX_UID}:rwx" "${LOGS_DIR}" 2>/dev/null || true
        # ACL por defecto en directorios (hereda al crear archivos nuevos)
        find "${LOGS_DIR}" -type d -exec setfacl \
            -m "d:u:$(id -u):rwx" -m "d:u:${NGINX_UID}:rwx" {} + 2>/dev/null || true
        echo -e "${BLUE}[INFO] ACLs de logs: uid $(id -u) y uid ${NGINX_UID} con rwx${NC}"
    else
        echo -e "${YELLOW}[WARN] setfacl no está instalado; ajusta permisos de ${LOGS_DIR} manualmente${NC}"
    fi
}

# Comando: start
cmd_start() {
    echo -e "${BLUE}[INFO] Iniciando Frontend Medical-System...${NC}"
    ensure_log_permissions
    docker compose -f "${COMPOSE_FILE}" up -d --build
    echo -e "${GREEN}[OK] Contenedor iniciado.${NC}"
    echo -e "${BLUE}[INFO] Puerto: 80${NC}"
    echo -e "${BLUE}[INFO] API Backend: ${VITE_API_URL}${NC}"
}

# Comando: stop
cmd_stop() {
    echo -e "${BLUE}[INFO] Deteniendo contenedor...${NC}"
    if is_running; then
        docker compose -f "${COMPOSE_FILE}" stop
        echo -e "${GREEN}[OK] Contenedor detenido.${NC}"
    else
        echo -e "${YELLOW}[WARN] El contenedor no está en ejecución.${NC}"
    fi
}

# Comando: restart
cmd_restart() {
    echo -e "${BLUE}[INFO] Reiniciando contenedor...${NC}"
    docker compose -f "${COMPOSE_FILE}" restart
    echo -e "${GREEN}[OK] Contenedor reiniciado.${NC}"
}

# Comando: status
cmd_status() {
    echo -e "${BLUE}[INFO] Estado del contenedor:${NC}"
    docker compose -f "${COMPOSE_FILE}" ps
    echo ""
    if is_running; then
        echo -e "${GREEN}[OK] Frontend está en ejecución.${NC}"
    else
        echo -e "${RED}[ERROR] Frontend no está en ejecución.${NC}"
    fi
}

# Comando: logs
cmd_logs() {
    echo -e "${BLUE}[INFO] Mostrando logs (Ctrl+C para salir)...${NC}"
    docker compose -f "${COMPOSE_FILE}" logs -f --tail=50
}

# Comando: build
cmd_build() {
    echo -e "${BLUE}[INFO] Construyendo imagen Docker del frontend...${NC}"
    docker compose -f "${COMPOSE_FILE}" build --no-cache
    echo -e "${GREEN}[OK] Imagen construida.${NC}"
}

# Comando: down
cmd_down() {
    echo -e "${BLUE}[INFO] Deteniendo y eliminando contenedor y red...${NC}"
    docker compose -f "${COMPOSE_FILE}" down
    echo -e "${GREEN}[OK] Contenedor y red eliminados.${NC}"
}

# Comando: clean
cmd_clean() {
    echo -e "${RED}[ADVERTENCIA] Esta operación ELIMINARÁ EL CONTENEDOR Y SUS VOLÚMENES.${NC}"
    echo -e "${RED}[ADVERTENCIA] Esta acción no se puede deshacer.${NC}"
    echo ""
    read -p "¿Estás seguro? Escribe 'SI' para confirmar: " confirm
    if [[ "${confirm}" == "SI" ]]; then
        echo -e "${BLUE}[INFO] Deteniendo contenedores...${NC}"
        docker compose -f "${COMPOSE_FILE}" down -v 2>/dev/null || true
        echo -e "${GREEN}[OK] Limpieza completada.${NC}"
    else
        echo -e "${YELLOW}[INFO] Operación cancelada.${NC}"
    fi
}

# Procesar comando
COMMAND="${1:-help}"

case "${COMMAND}" in
    start)
        cmd_start
        ;;
    stop)
        cmd_stop
        ;;
    restart)
        cmd_restart
        ;;
    status)
        cmd_status
        ;;
    logs)
        cmd_logs
        ;;
    build)
        cmd_build
        ;;
    down)
        cmd_down
        ;;
    clean)
        cmd_clean
        ;;
    help|--help|-h)
        show_help
        ;;
    *)
        echo -e "${RED}[ERROR] Comando desconocido: ${COMMAND}${NC}"
        echo ""
        show_help
        exit 1
        ;;
esac