# Permisos de logs del frontend (ACLs)

> **Fecha:** 2026-12-12
> **Ámbito:** `frontend/docker-compose.yml`, `frontend/start.sh`, `frontend/nginx/logs/`
> **Commit de referencia:** `2030627`

## Contexto

El frontend se sirve con la imagen `nginxinc/nginx-unprivileged:1.25-alpine`,
que corre como usuario **`nginx` (UID/GID 101)**. El `docker-compose.yml` monta:

```yaml
volumes:
  - ./nginx/logs:/var/log/nginx
```

El bind-mount reemplaza por completo el directorio `/var/log/nginx` de la
imagen. Ese directorio, en la imagen original, contiene dos symlinks:

```
access.log -> /dev/stdout
error.log  -> /dev/stderr
```

Al montar un directorio del host encima, esos symlinks desaparecen y nginx
intenta crear archivos reales en el host. Como el UID 101 no es el dueño del
directorio (propiedad de `yan:1000`) ni tiene permiso de escritura, el proceso
aborta:

```
nginx: [alert] could not open error log file: open() "/var/log/nginx/error.log" failed (13: Permission denied)
2026/12/12 08:54:58 [emerg] 1#1: open() "/var/log/nginx/error.log" failed (13: Permission denied)
```

El contenedor entra en bucle de reinicio (`Restarting (1)`).

## Solución: ACLs

Se necesitan **dos UIDs distintos** escribiendo en el mismo directorio:

| Usuario | UID | Origen |
|---|---|---|
| `yan` | 1000 | Usuario local del host |
| `nginx` | 101 | Usuario dentro de la imagen |

La solución es usar **ACLs POSIX** (`setfacl`) en lugar de:

- `chown 101:101` → requiere `sudo` y deja al usuario local sin ser dueño.
- `chmod 777` → da escritura a cualquier usuario del sistema.
- Quitar el bind-mount → los logs solo quedan en `docker logs`.

### ACL de acceso (archivos existentes)

```bash
setfacl -R -m u:$(id -u):rwx -m u:101:rwx frontend/nginx/logs
```

### ACL por defecto (archivos nuevos)

Sin esto, los archivos creados después por nginx (p. ej. un `access.log`
rotado) no heredarían los permisos y volvería el fallo. Hay que aplicarlo a
cada directorio:

```bash
find frontend/nginx/logs -type d \
  -exec setfacl -m "d:u:$(id -u):rwx" -m "d:u:101:rwx" {} +
```

### Verificación

```bash
getfacl -p frontend/nginx/logs
```

Salida esperada (resumida):

```
# file: frontend/nginx/logs
# owner: yan
# group: yan
user::rwx
user:101:rwx
user:yan:rwx
group::r-x
mask::rwx
other::r-x
default:user::rwx
default:user:101:rwx
default:user:yan:rwx
default:group::r-x
default:mask::rwx
default:other::r-x
```

Prueba de escritura real con ambos usuarios:

```bash
# como nginx (UID 101) dentro del contenedor
docker exec -u 101 frontend-medical sh -c \
  'echo "escrito por nginx" > /var/log/nginx/probe.log'

# como usuario local sobre el mismo archivo
echo "escrito por $(id -un)" >> frontend/nginx/logs/probe.log

# limpieza
rm -f frontend/nginx/logs/probe.log
```

## Automatización

`frontend/start.sh` aplica las ACLs antes de `docker compose up -d --build`:

```bash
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
```

Se ejecuta tanto con `./frontend/start.sh start` como con `./start-all.sh start`
y `./start-all.sh restart`, porque ambos caminos terminan en ese script.

`NGINX_UID`/`NGINX_GID` están definidos al inicio de `frontend/start.sh` como
`101`. Si se cambia la imagen base, hay que verificar el UID real:

```bash
docker run --rm --entrypoint id nginxinc/nginx-unprivileged:1.25-alpine
```

## Requisito: soporte de ACLs

`setfacl`/`getfacl` vienen del paquete `acl`:

| Distribución | Instalación |
|---|---|
| Arch / Manjaro | `sudo pacman -S acl` |
| Debian / Ubuntu | `sudo apt install acl` |
| Fedora / RHEL | `sudo dnf install acl` |

Comprobar si el sistema de archivos las soporta:

```bash
findmnt -T . -o TARGET,FSTYPE,OPTIONS
```

La mayoría de sistemas de archivos locales (ext4, xfs, btrfs) las soportan de
forma nativa. NFS puede requerir configuración adicional en el servidor.

Si no hay `setfacl`, las alternativas son:

1. Quitar el bind-mount de logs y usar `docker logs -f frontend-medical`
   (fue el estado temporal en el commit `74c0141`).
2. `sudo chown 101:101 frontend/nginx/logs` (rompe la escritura del usuario
   local, que pasaría a depender de `sudo`).
3. `chmod 777` (no recomendado).

## Notas y limitaciones

- Las ACLs se pierden si se borra y recrea el directorio; `start.sh` las
  reaplica automáticamente.
- En Docker **rootless** los UIDs del contenedor se mapean a UIDs del host; el
  UID visible puede no ser `101`. En ese caso, obtener el UID mapeado con
  `docker exec frontend-medical id` y usar ese valor en la ACL.
- Las ACLs viven en el inodo del host: funcionan igual para volúmenes bind
  mount, independientemente de si el daemon corre como root.
- El `mask` de los archivos puede aparecer como `rw-`, lo cual es suficiente
  para escribir; los directorios sí necesitan `rwx` para crear/borrar entradas.
- Logs nativos del contenedor (sin depender del bind-mount):

  ```bash
  docker logs -f frontend-medical
  # o desde el orquestador
  ./start-all.sh logs
  ```

## Referencias

- `frontend/start.sh` — automatización de ACLs.
- `frontend/docker-compose.yml` — bind-mount `./nginx/logs:/var/log/nginx`.
- `README.md` §7 — resumen y comandos rápidos.
- `progress.md` — registro de la corrección y verificación.
