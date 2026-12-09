#!/usr/bin/env bash
# ============================================================================
# start.sh — Gestión del contenedor PostgreSQL Medical-Vital
// Uso: ./start.sh [comando]
// Comandos: start, stop, restart, status, logs, build, down, clean, help
// ============================================================================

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

# Verificar que docker-compose esté disponible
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
    echo -e "${YELLOW}[INFO] Copia el archivo .env.example o crea uno manualmente.${NC}"
    exit 1
fi

# Cargar variables de entorno
set -a
source "${ENV_FILE}"
set +a

# Función: mostrar ayuda
show_help() {
    echo -e "${BLUE}================================================================${NC}"
    echo -e "${BLUE}  PostgreSQL Medical-Vital - Gestión de Contenedor${NC}"
    echo -e "${BLUE}================================================================${NC}"
    echo ""
    echo -e "Uso: ./start.sh [comando]"
    echo ""
    echo -e "Comandos disponibles:"
    echo -e "  ${GREEN}start${NC}    - Construye (si es necesario) y inicia el contenedor"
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
    docker compose -f "${COMPOSE_FILE}" ps --services 2>/dev/null | grep -q "postgres-medical" \
        && docker compose -f "${COMPOSE_FILE}" ps postgres-medical 2>/dev/null | grep -q "running"
}

# Comando: start
cmd_start() {
    echo -e "${BLUE}[INFO] Iniciando PostgreSQL Medical-Vital...${NC}"
    if is_running; then
        echo -e "${YELLOW}[WARN] El contenedor ya está en ejecución.${NC}"
    else
        docker compose -f "${COMPOSE_FILE}" up -d --build
        echo -e "${GREEN}[OK] Contenedor iniciado.${NC}"
        echo -e "${BLUE}[INFO] Puerto: ${POSTGRES_PORT:-5432}${NC}"
        echo -e "${BLUE}[INFO] Base de datos: ${POSTGRES_DB}${NC}"
        echo -e "${BLUE}[INFO] Usuario: ${POSTGRES_USER}${NC}"
    fi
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
        echo -e "${GREEN}[OK] PostgreSQL está en ejecución.${NC}"
    else
        echo -e "${RED}[ERROR] PostgreSQL no está en ejecución.${NC}"
    fi
}

# Comando: logs
cmd_logs() {
    echo -e "${BLUE}[INFO] Mostrando logs (Ctrl+C para salir)...${NC}"
    docker compose -f "${COMPOSE_FILE}" logs -f --tail=50
}

# Comando: build
cmd_build() {
    echo -e "${BLUE}[INFO] Construyendo imagen Docker...${NC}"
    docker compose -f "${COMPOSE_FILE}" build --no-cache
    echo -e "${GREEN}[OK] Imagen construida.${NC}"
}

# Comando: down
cmd_down() {
    echo -e "${BLUE}[INFO] Deteniendo y eliminando contenedor y red...${NC}"
    docker compose -f "${COMPOSE_FILE}" down
    echo -e "${GREEN}[OK] Contenedor y red eliminados.${NC}"
    echo -e "${YELLOW}[INFO] Los datos en ./data/ se conservan.${NC}"
}

# Comando: clean
cmd_clean() {
    echo -e "${RED}[ADVERTENCIA] Esta operación ELIMINARÁ TODOS LOS DATOS de ./data/${NC}"
    echo -e "${RED}[ADVERTENCIA] Esta acción no se puede deshacer.${NC}"
    echo ""
    read -p "¿Estás seguro? Escribe 'SI' para confirmar: " confirm
    if [[ "${confirm}" == "SI" ]]; then
        echo -e "${BLUE}[INFO] Deteniendo contenedores...${NC}"
        docker compose -f "${COMPOSE_FILE}" down -v 2>/dev/null || true
        echo -e "${BLUE}[INFO] Eliminando volúmenes y datos...${NC}"
        rm -rf "${SCRIPT_DIR}/data"/*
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