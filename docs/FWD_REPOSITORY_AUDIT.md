# ENGRAIN — auditoría de repositorio FWD

Fecha: 2026-12-07. Referencias comparadas desde `origin/main` y `origin/ray`; commit de `ray` al iniciar la auditoría: `4c97111`.

## Ramas y divergencia

| Referencia | Estado observado |
| --- | --- |
| `origin/main` | `cca6069` — merge de PR #34. |
| `origin/ray` | `4c97111` — cuatro commits de ENGRAIN posteriores al punto compartido. |
| `develop` remoto | No existe. |
| Otras ramas remotas | No hay refs `refs/heads/*` aparte de `main` y `ray`. |
| `main` local | `ef48572`, 35 commits detrás de `origin/main`; no se usó para preparar el cambio. |
| Worktree preexistente | Hay un worktree separado en `.worktrees/landing-software-cards` con rama local `feat/landing-software-cards`; su upstream remoto figura como eliminado. No se creó, eliminó ni modificó en esta auditoría. |

En la comparación de commits `origin/main...origin/ray`, `main` tiene un commit de merge exclusivo y `ray` tiene cuatro commits exclusivos. El diff de contenido entre las puntas abarca 44 rutas antes de los cambios de este PR: consulta VIN vPIC, gobernanza, documentación de base de datos y pruebas. Por eso `main` no se reporta como conteniendo los últimos cambios de `ray`.

Los cuatro commits exclusivos de `ray` están fechados el 7 de diciembre de 2026; sus horas de autor y committer coinciden. Sus mensajes usan prefijos convencionales (`feat`, `docs`, `test`). No se reescribió ni se retrofechó historial. Los commits de merge históricos permanecen intactos.

## Pull requests e integración

- El mensaje del commit actual de `origin/main` identifica el merge de PR #34.
- `refs/pull/35/head` coincidía con `origin/ray` en `4c97111`, por lo que los commits de esta auditoría se enviarán al PR existente #35, sin abrir otro PR ni crear una rama.
- El protocolo Git remoto expone referencias numeradas hasta PR #35, pero no permite consultar por sí solo títulos, estado abierto/cerrado, revisiones ni checks. El GitHub CLI no está disponible en este entorno y la conexión de GitHub para este agente no está instalada; por eso no se afirma el estado actual de todos los PRs ni del check run de #35.
- El workflow de CI existe en `.github/workflows/ci.yml`: corre en push, pull request y ejecución manual; fija Node 22, provisiona PostgreSQL efímero, aplica migraciones, compila backend/frontend, ejecuta sus suites unitarias, audita dependencias y ejecuta Gitleaks con historial completo (`fetch-depth: 0`). El job no activa los tres grupos DB opt-in; sus 17 casos continúan omitidos en CI mientras no se agregue una etapa local segura.
- Reglas de protección de `main`, aprobaciones requeridas y configuración de merge queue viven en los ajustes de GitHub, no en el repositorio; no se pudieron inspeccionar desde esta sesión. No se cambió `main`.

## README y configuración

`README.md` documenta objetivo, arquitectura/stack, Node 22, instalación de cada paquete, comandos frontend/backend, configuración de Prisma, pruebas, variables, n8n, despliegue y limitaciones conocidas. El detalle de cada variable y su validación se mantiene en `backend/.env.example` y `backend/src/config/env.ts`.

El `.env.example` de backend ahora usa una URL **local sintética** para `engrain_dev` y deja vacías las variables opcionales de almacenamiento privado. `SUPABASE_URL` y `SUPABASE_SERVICE_ROLE_KEY` deben configurarse juntas sólo si se habilita el Storage privado. Las variables heredadas de TypeSafe y `DEEPSEEK_API_BASE_URL` son alias obsoletos y no se presentan como configuración nueva; `CORS_ORIGINS` se deriva internamente de `CORS_ORIGIN`.

`.gitignore` excluye node_modules, dist, cobertura, outputs Playwright y caché TypeScript. Se retiraron del índice 12 archivos Playwright que estaban versionados por ejecuciones anteriores (capturas, traces, contextos y marcadores); quedan en el disco local y los patrones de ignore previenen que vuelvan a añadirse. No hay dependencias `node_modules` ni `dist` rastreadas.

## Secretos

- Los únicos archivos de entorno rastreados son `backend/.env.example` y `frontend/.env.example`; no se encontró un `.env` real rastreado.
- Una búsqueda redacted de patrones de alta confianza (tokens GitHub, AWS access keys, tokens Slack, claves `sk-` y claves PEM privadas) en el historial Git alcanzable y en la punta actual no detectó coincidencias. La búsqueda no sustituye un escaneo de entropía completo.
- Gitleaks está configurado en el workflow para leer historial completo. No hay binario local Gitleaks ni resultados accesibles del check remoto en esta sesión, por lo que queda pendiente confirmar el resultado de ese job después del push.
- Si el escaneo remoto encuentra una credencial real, revocar/rotar con el proveedor y registrar únicamente el archivo/commit, nunca el valor. No se reescribió el historial.

## Alcance de este PR y estado de `main`

Las correcciones documentales, la limpieza de artefactos y el endurecimiento de `.env.example` se incorporan a `ray`/PR #35. El flujo `main` queda sin cambios locales ni remotos. Tras aprobar el PR, GitHub debe integrar y ejecutar CI antes de que `main` contenga este contenido; esta auditoría no simula esa integración.
