#!/usr/bin/env bash
# ============================================================================
# start-all.sh — Gestión completa de Medical-Vital
// Lanza todos los contenedores: PostgreSQL, Backend y Frontend
// Uso: ./start-all.sh [comando]
// Comandos: start, stop, restart, status, logs, build, down, clean, help
// ============================================================================

set -euo pipefail

# Colores para salida
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
CYAN='\033[0;36m'
NC='\033[0m' # No Color

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

POSTGRES_DIR="${SCRIPT_DIR}/postgresql-medical"
BACKEND_DIR="${SCRIPT_DIR}/backend"
FRONTEND_DIR="${SCRIPT_DIR}/frontend"

# Verificar que docker esté disponible
if ! command -v docker &> /dev/null; then
    echo -e "${RED}[ERROR] Docker no está instalado.${NC}"
    exit 1
fi

if ! docker compose version &> /dev/null && ! command -v docker-compose &> /dev/null; then
    echo -e "${RED}[ERROR] Docker Compose no está instalado.${NC}"
    exit 1
fi

# Función: mostrar ayuda
show_help() {
    echo -e "${BLUE}================================================================${NC}"
    echo -e "${BLUE}  Medical-Vital - Gestión Completa de Contenedores${NC}"
    echo -e "${BLUE}================================================================${NC}"
    echo ""
    echo -e "${CYAN}Componentes:${NC}"
    echo -e "  1. ${GREEN}PostgreSQL${NC}  - Base de datos (puerto 5432)"
    echo -e "  2. ${GREEN}Backend${NC}     - API REST (puerto 3000)"
    echo -e "  3. ${GREEN}Frontend${NC}    - Aplicación web (puerto 80)"
    echo ""
    echo -e "Uso: ./start-all.sh [comando]"
    echo ""
    echo -e "Comandos disponibles:"
    echo -e "  ${GREEN}start${NC}    - Inicia todos los contenedores (en orden: DB → Backend → Frontend)"
    echo -e "  ${GREEN}stop${NC}     - Detiene todos los contenedores"
    echo -e "  ${GREEN}restart${NC}  - Reinicia todos los contenedores"
    echo -e "  ${GREEN}status${NC}   - Muestra el estado de todos los contenedores"
    echo -e "  ${GREEN}logs${NC}     - Muestra los logs de todos los contenedores"
    echo -e "  ${GREEN}build${NC}    - Construye todas las imágenes desde cero"
    echo -e "  ${GREEN}down${NC}     - Detiene y elimina contenedores y redes"
    echo -e "  ${GREEN}clean${NC}    - Elimina todo (¡CUIDADO: borra datos!)"
    echo -e "  ${GREEN}help${NC}     - Muestra esta ayuda"
    echo ""
    echo -e "${CYAN}Una vez iniciado:${NC}"
    echo -e "  📱 Aplicación web:  http://localhost"
    echo -e "  🔌 API Backend:     http://localhost:3000"
    echo -e "  🗄️  Base de datos:   localhost:5432"
    echo ""
    echo -e "Ejemplos:"
    echo -e "  ./start-all.sh start"
    echo -e "  ./start-all.sh status"
    echo -e "  ./start-all.sh logs"
    echo ""
}

# Función: ejecutar comando en un directorio específico
run_in_dir() {
    local dir="$1"
    local cmd="$2"
    local desc="$3"

    if [[ ! -f "${dir}/start.sh" ]]; then
        echo -e "${RED}[ERROR] No se encontró start.sh en ${dir}${NC}"
        return 1
    fi

    echo -e "${BLUE}[INFO] ${desc}...${NC}"
    (cd "${dir}" && ./start.sh "${cmd}")
    local exit_code=$?
    if [[ ${exit_code} -ne 0 ]]; then
        echo -e "${RED}[ERROR] Falló: ${desc}${NC}"
        return ${exit_code}
    fi
    return 0
}

# Función: iniciar todo
cmd_start() {
    echo -e "${BLUE}================================================================${NC}"
    echo -e "${BLUE}  Iniciando Medical-Vital${NC}"
    echo -e "${BLUE}================================================================${NC}"
    echo ""

    # 1. Iniciar PostgreSQL
    run_in_dir "${POSTGRES_DIR}" "start" "Iniciando PostgreSQL"
    if [[ $? -ne 0 ]]; then
        echo -e "${RED}[ERROR] No se pudo iniciar PostgreSQL. Abortando.${NC}"
        exit 1
    fi
    echo ""

    # Esperar a que PostgreSQL esté listo
    echo -e "${BLUE}[INFO] Esperando a que PostgreSQL esté listo...${NC}"
    sleep 5
    echo ""

    # 2. Iniciar Backend
    run_in_dir "${BACKEND_DIR}" "start" "Iniciando Backend"
    if [[ $? -ne 0 ]]; then
        echo -e "${RED}[ERROR] No se pudo iniciar Backend. Abortando.${NC}"
        exit 1
    fi
    echo ""

    # Esperar a que Backend esté listo
    echo -e "${BLUE}[INFO] Esperando a que Backend esté listo...${NC}"
    sleep 5
    echo ""

    # 3. Iniciar Frontend
    run_in_dir "${FRONTEND_DIR}" "start" "Iniciando Frontend"
    if [[ $? -ne 0 ]]; then
        echo -e "${RED}[ERROR] No se pudo iniciar Frontend. Abortando.${NC}"
        exit 1
    fi
    echo ""

    echo -e "${GREEN}================================================================${NC}"
    echo -e "${GREEN}  ¡Medical-Vital está en línea!${NC}"
    echo -e "${GREEN}================================================================${NC}"
    echo ""
    echo -e "${CYAN}Acceso a la aplicación:${NC}"
    echo -e "  📱  Frontend (aplicación):  ${CYAN}http://localhost${NC}"
    echo -e "  🔌  API Backend:            ${CYAN}http://localhost:3000${NC}"
    echo -e "  🗄️   Base de datos:          ${CYAN}localhost:5432${NC}"
    echo ""
    echo -e "${CYAN}Cuentas de acceso:${NC}"
    echo -e "  Usuario:  admin@medical-vital.ve"
    echo -e "  Contraseña: Test1234!"
    echo ""
    echo -e "${CYAN}Para ver logs:${NC}  ./start-all.sh logs"
    echo -e "${CYAN}Para ver estado:${NC} ./start-all.sh status"
    echo ""
}

# Comando: stop
cmd_stop() {
    echo -e "${BLUE}[INFO] Deteniendo todos los contenedores...${NC}"
    run_in_dir "${FRONTEND_DIR}" "stop" "Deteniendo Frontend"
    run_in_dir "${BACKEND_DIR}" "stop" "Deteniendo Backend"
    run_in_dir "${POSTGRES_DIR}" "stop" "Deteniendo PostgreSQL"
    echo -e "${GREEN}[OK] Todos los contenedores detenidos.${NC}"
}

# Comando: restart
cmd_restart() {
    cmd_stop
    echo ""
    cmd_start
}

# Comando: status
cmd_status() {
    echo -e "${BLUE}================================================================${NC}"
    echo -e "${BLUE}  Estado de Medical-Vital${NC}"
    echo -e "${BLUE}================================================================${NC}"
    echo ""

    echo -e "${CYAN}PostgreSQL:${NC}"
    (cd "${POSTGRES_DIR}" && ./start.sh status)
    echo ""

    echo -e "${CYAN}Backend:${NC}"
    (cd "${BACKEND_DIR}" && ./start.sh status)
    echo ""

    echo -e "${CYAN}Frontend:${NC}"
    (cd "${FRONTEND_DIR}" && ./start.sh status)
    echo ""

    echo -e "${CYAN}Acceso:${NC}"
    echo -e "  📱  Frontend:  http://localhost"
    echo -e "  🔌  API:       http://localhost:3000"
    echo -e "  🗄️   DB:        localhost:5432"
}

# Comando: logs
cmd_logs() {
    echo -e "${BLUE}[INFO] Mostrando logs (Ctrl+C para salir)...${NC}"
    echo ""
    docker compose -f "${POSTGRES_DIR}/docker-compose.yml" logs -f --tail=20 &
    docker compose -f "${BACKEND_DIR}/docker-compose.yml" logs -f --tail=20 &
    docker compose -f "${FRONTEND_DIR}/docker-compose.yml" logs -f --tail=20 &
    wait
}

# Comando: build
cmd_build() {
    echo -e "${BLUE}[INFO] Construyendo todas las imágenes...${NC}"
    run_in_dir "${POSTGRES_DIR}" "build" "Construyendo PostgreSQL"
    run_in_dir "${BACKEND_DIR}" "build" "Construyendo Backend"
    run_in_dir "${FRONTEND_DIR}" "build" "Construyendo Frontend"
    echo -e "${GREEN}[OK] Todas las imágenes construidas.${NC}"
}

# Comando: down
cmd_down() {
    echo -e "${BLUE}[INFO] Deteniendo y eliminando todos los contenedores...${NC}"
    run_in_dir "${FRONTEND_DIR}" "down" "Deteniendo Frontend"
    run_in_dir "${BACKEND_DIR}" "down" "Deteniendo Backend"
    run_in_dir "${POSTGRES_DIR}" "down" "Deteniendo PostgreSQL"
    echo -e "${GREEN}[OK] Todos los contenedores eliminados.${NC}"
}

# Comando: clean
cmd_clean() {
    echo -e "${RED}[ADVERTENCIA] Esta operación ELIMINARÁ TODO:${NC}"
    echo -e "  - Contenedores de PostgreSQL, Backend y Frontend"
    echo -e "  - Datos de la base de datos (./postgresql-medical/data/)"
    echo -e "  - Redes de Docker"
    echo ""
    echo -e "${RED}[ADVERTENCIA] Esta acción no se puede deshacer.${NC}"
    echo ""
    read -p "¿Estás seguro? Escribe 'SI' para confirmar: " confirm
    if [[ "${confirm}" == "SI" ]]; then
        echo -e "${BLUE}[INFO] Deteniendo y eliminando todo...${NC}"
        run_in_dir "${FRONTEND_DIR}" "down" "Deteniendo Frontend" || true
        run_in_dir "${BACKEND_DIR}" "down" "Deteniendo Backend" || true
        run_in_dir "${POSTGRES_DIR}" "down" "Deteniendo PostgreSQL" || true
        echo -e "${BLUE}[INFO] Eliminando datos persistentes...${NC}"
        rm -rf "${POSTGRES_DIR}/data"/*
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