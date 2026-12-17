# Guía Docker y despliegue SSH de Nexova

Esta guía describe cómo ejecutar la plataforma según su arquitectura actual: desarrollo local con recarga en caliente y despliegue de producción en una VPS Ubuntu. El stack consta de una API FastAPI (`api`) y un contenedor `interfaces` que ejecuta el website Next.js en el puerto 3000 y el backoffice Next.js en el 3001.

> **Seguridad:** no publiques el archivo raíz `.env`, no lo copies desde tu equipo a la VPS y no compartas su contenido. La producción limita los puertos de las interfaces a `127.0.0.1` de la VPS; accede con el túnel SSH descrito más abajo. No hace falta abrir los puertos 3000, 3001 o 8000 en el firewall.

## Requisitos

- Docker Engine y Docker Compose v2.
- Git para obtener el repositorio.
- Para administrar la VPS: acceso SSH a la máquina.
- `openssl` para generar una clave de desarrollo si aún no tienes un `.env`.

Ejecuta los comandos de Docker desde la raíz del repositorio, donde están `docker-compose.yml` y `docker-compose.prod.yml`.

## Arquitectura y modos

| Modo       | Compose                   | Uso                                                                                   | Puertos del host                                                                                   |
| ---------- | ------------------------- | ------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------- |
| Desarrollo | `docker-compose.yml`      | Bind mounts, Next.js dev y recarga de FastAPI.                                        | `3000`, `3001`, `8000`                                                                             |
| Producción | `docker-compose.prod.yml` | Imágenes de producción, sin bind mounts, reinicio automático y persistencia de datos. | Website y backoffice solo en `127.0.0.1:3000` y `127.0.0.1:3001`; API únicamente en la red Docker. |

Los servicios comparten la red `nexova-network`. El backoffice usa `API_INTERNAL_URL=http://api:8000` para que Next.js reenvíe sus rutas `/api/backend/*` a la API por nombre de servicio Docker. `localhost` dentro de un contenedor apuntaría a ese mismo contenedor, no al otro servicio.

El contenedor `interfaces` inicia las dos aplicaciones Next.js en procesos separados. Los bind mounts de desarrollo conectan `uis/website` y `uis/backoffice` del host con el contenedor; volúmenes aparte conservan los `node_modules` instalados.

## Desarrollo local

### 1. Preparar el `.env` una vez

El `.env` raíz está excluido por Git. No se debe añadir al repositorio. Para crear una configuración local de desarrollo con una clave aleatoria, ejecuta desde la raíz:

```bash
umask 077
printf 'SECRET_KEY=%s\nACCESS_TOKEN_EXPIRE_MINUTES=60\nCORS_ORIGINS=http://localhost:3000,http://localhost:3001\n' \
  "$(openssl rand -hex 32)" > .env
```

El comando guarda el secreto directamente en `.env` y no lo imprime. Si ya tienes un `.env`, no lo sobrescribas. Para comprobar que Git lo ignora, ejecuta `git check-ignore -v .env` (no uses `cat .env`).

### 2. Levantar la plataforma

```bash
docker compose up --build
```

La primera ejecución construye las imágenes. La terminal muestra los logs; para dejar los servicios en segundo plano, usa `docker compose up --build -d`.

| Aplicación                            | URL local                                  |
| ------------------------------------- | ------------------------------------------ |
| Website                               | <http://localhost:3000>                    |
| Backoffice                            | <http://localhost:3001>                    |
| API health                            | <http://localhost:8000/health>             |
| API a través del proxy del backoffice | <http://localhost:3001/api/backend/health> |
| Documentación interactiva de FastAPI  | <http://localhost:8000/docs>               |

Los cambios guardados en los fuentes de website y backoffice deben aparecer mediante Next.js dev sin reconstruir la imagen. La API usa Uvicorn `--reload`.

### Comandos útiles de desarrollo

```bash
# Ver estado de los servicios
docker compose ps

# Seguir los logs de todos los servicios
docker compose logs -f

# Seguir los logs de un servicio
docker compose logs -f interfaces
docker compose logs -f api

# Detener contenedores y red; conserva los volúmenes nombrados
docker compose down

# Detener y eliminar también volúmenes (borra datos locales persistidos)
docker compose down --volumes
```

Usa `down --volumes` solo si realmente quieres borrar los volúmenes locales.

## Despliegue en la VPS por SSH

La VPS usada para esta instalación tiene la IP `162.243.217.68` y el checkout se encuentra en `/opt/nexova-briefing`. Si la IP o la ruta cambian, reemplázalas en los comandos. La rama desplegada es `feat/docker-compose-dev`; verifica la rama y commit en la VPS para saber exactamente qué código corre.

### 1. Conectarse a la VPS

Desde una terminal local o de Codespaces:

```bash
ssh root@162.243.217.68
```

La contraseña (si SSH la solicita) se introduce en la terminal y no debe compartirse. Una vez conectado, todos los siguientes comandos de esta sección se ejecutan **en la VPS**.

### 2. Actualizar el checkout

Primero publica el cambio aprobado en la rama remota desde tu flujo habitual. Luego, en la VPS:

```bash
cd /opt/nexova-briefing
git fetch origin
git switch feat/docker-compose-dev
git pull --ff-only origin feat/docker-compose-dev

git branch --show-current
git rev-parse --short HEAD
```

No ejecutes `git reset --hard` para resolver divergencias sin revisar antes los cambios locales de la VPS.

### 3. Crear el secreto en la VPS si falta

El `.env` de producción se crea directamente en la VPS y no se transfiere desde Codespaces o un portátil. Si aún no existe un archivo con `SECRET_KEY`, créalo con permisos privados:

```bash
cd /opt/nexova-briefing
if ! grep -q '^SECRET_KEY=.' .env 2>/dev/null; then
  umask 077
  printf 'SECRET_KEY=%s\nACCESS_TOKEN_EXPIRE_MINUTES=60\n' \
    "$(openssl rand -hex 32)" > .env
fi
chmod 600 .env
```

El bloque no imprime la clave y conserva un `.env` existente que ya tenga `SECRET_KEY`. Nunca pegues la salida de `cat .env` en un chat o issue.

### 4. Construir y arrancar producción

```bash
cd /opt/nexova-briefing
docker compose -f docker-compose.prod.yml config --quiet
docker compose -f docker-compose.prod.yml up -d --build
docker compose -f docker-compose.prod.yml ps
```

La API no publica un puerto en el host. `interfaces` solo enlaza los puertos de website y backoffice a loopback (`127.0.0.1`), y los contenedores se comunican por `nexova-network`. El volumen `api_data` persiste datos de la API a través de recreaciones de contenedores.

Comprueba las respuestas directamente en la VPS:

```bash
curl -sS -o /dev/null -w 'website: %{http_code}\n' http://127.0.0.1:3000
curl -sS -o /dev/null -w 'backoffice: %{http_code}\n' http://127.0.0.1:3001
curl -sS -o /dev/null -w 'API vía proxy: %{http_code}\n' http://127.0.0.1:3001/api/backend/health
```

Se espera `200` en cada comprobación. Para diagnosticar:

```bash
docker compose -f docker-compose.prod.yml ps
docker compose -f docker-compose.prod.yml logs --tail=100
```

La forma detenida `up -d` mantiene los contenedores ejecutándose aunque cierres la sesión SSH. No hace falta dejar una terminal de logs abierta.

### 5. Abrir el túnel privado

Abre **otra terminal en tu computadora o Codespace**, distinta de la sesión SSH donde administras la VPS. Ejecuta:

```bash
ssh -o ExitOnForwardFailure=yes -N \
  -L 3000:127.0.0.1:3000 \
  -L 3001:127.0.0.1:3001 \
  root@162.243.217.68
```

Mantén esa terminal abierta mientras uses las aplicaciones. En tu equipo visita <http://localhost:3000> y <http://localhost:3001>. En Codespaces, si corresponde, abre la vista **Ports/Puertos** y usa los enlaces de los puertos reenviados, manteniendo su visibilidad privada.

El túnel transporta el tráfico por SSH; no requiere publicar 3000/3001 en Internet ni abrirlos en UFW o en el firewall del proveedor. Si el túnel falla, comprueba la IP, el usuario SSH y que el acceso al puerto 22 funcione. No cambies reglas de firewall a ciegas, para evitar perder acceso.

### Actualizar o detener producción

Después de subir a Git la versión que quieres desplegar, actualiza y reconstruye en la VPS:

```bash
cd /opt/nexova-briefing
git pull --ff-only origin feat/docker-compose-dev
docker compose -f docker-compose.prod.yml up -d --build
docker compose -f docker-compose.prod.yml ps
```

Para detener el stack sin borrar el volumen de datos:

```bash
docker compose -f docker-compose.prod.yml down
```

No uses `down --volumes` en producción salvo que quieras borrar intencionalmente los datos persistidos.

## Diagnóstico rápido

| Síntoma                                         | Comprobación inicial                                                                                                                                                            |
| ----------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Compose no arranca por variables requeridas     | Asegúrate de estar en la raíz y revisa la existencia de `.env` sin mostrar su contenido. En desarrollo son necesarios `SECRET_KEY` y `CORS_ORIGINS`.                            |
| Website/backoffice no abre en local             | `docker compose ps` y `docker compose logs --tail=80 interfaces`.                                                                                                               |
| API no responde                                 | En desarrollo, `curl -i http://localhost:8000/health`; en VPS, usa `127.0.0.1:3001/api/backend/health` y revisa `docker compose -f docker-compose.prod.yml logs --tail=80 api`. |
| Cambios no se reflejan en desarrollo            | Confirma que ejecutas el Compose de desarrollo desde la raíz y que los bind mounts están presentes con `docker compose config --quiet`; revisa logs de `interfaces`.            |
| SSH funciona pero la app no abre desde el túnel | Verifica primero los `curl` locales dentro de la VPS. Si responden, comprueba que el túnel siga abierto y que los puertos reenviados de Codespaces sean privados.               |
| `502` en la ruta API del backoffice             | Revisa logs de `interfaces` y `api`, que ambos servicios estén activos y que `API_INTERNAL_URL` conserve `http://api:8000`.                                                     |

## Seguridad y límites de esta instalación

- El Compose de desarrollo publica puertos para el host de desarrollo; no lo uses como configuración de producción.
- El Compose de producción no configura dominio, proxy HTTPS ni exposición web pública. El acceso documentado es privado por SSH.
- `SECRET_KEY` es un secreto de entorno: debe ser distinto por entorno, mantenerse fuera de Git y no imprimirse en logs.
- Los `.dockerignore` de `uis/` y `services/` excluyen `.env` y archivos de desarrollo del contexto de build.
