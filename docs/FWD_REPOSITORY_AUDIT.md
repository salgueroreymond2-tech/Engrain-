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
- El PR existente #35 apunta de `ray` a `main`; se actualizó ese PR, sin abrir otro ni crear ramas.
- PR #35 quedó abierto con el título `chore(repo): improve FWD repository structure documentation and checks`. En el commit `5476e00`, los cuatro checks de CI (pruebas y Gitleaks, en push y PR) finalizaron en `SUCCESS`.
- CI provisiona PostgreSQL efímero y ejecuta `prisma migrate deploy`, validando el replay de migraciones en una base aislada. Las suites unitarias todavía omiten 17 pruebas que requieren configuración PostgreSQL adicional; la validación de migraciones no equivale a ejecutar esos casos.
- Reglas de protección de `main`, aprobaciones requeridas y configuración de merge queue viven en los ajustes de GitHub, no en el repositorio; no se pudieron inspeccionar desde esta sesión. No se cambió `main`.

## README y configuración

`README.md` documenta objetivo, arquitectura/stack, Node 22, instalación de cada paquete, comandos frontend/backend, configuración de Prisma, pruebas, variables, n8n, despliegue y limitaciones conocidas. El detalle de cada variable y su validación se mantiene en `backend/.env.example` y `backend/src/config/env.ts`.

El `.env.example` de backend ahora usa una URL **local sintética** para `engrain_dev` y deja vacías las variables opcionales de almacenamiento privado. `SUPABASE_URL` y `SUPABASE_SERVICE_ROLE_KEY` deben configurarse juntas sólo si se habilita el Storage privado. Las variables heredadas de TypeSafe y `DEEPSEEK_API_BASE_URL` son alias obsoletos y no se presentan como configuración nueva; `CORS_ORIGINS` se deriva internamente de `CORS_ORIGIN`.

`.gitignore` excluye node_modules, dist, cobertura, outputs Playwright y caché TypeScript. Se retiraron del índice 12 archivos Playwright que estaban versionados por ejecuciones anteriores (capturas, traces, contextos y marcadores); quedan en el disco local y los patrones de ignore previenen que vuelvan a añadirse. No hay dependencias `node_modules` ni `dist` rastreadas.

## Secretos

- Los únicos archivos de entorno rastreados son `backend/.env.example` y `frontend/.env.example`; no se encontró un `.env` real rastreado.
- Una búsqueda redacted de patrones de alta confianza (tokens GitHub, AWS access keys, tokens Slack, claves `sk-` y claves PEM privadas) en el historial Git alcanzable y en la punta actual no detectó coincidencias. La búsqueda no sustituye un escaneo de entropía completo.
- Gitleaks está configurado en el workflow con historial completo (`fetch-depth: 0`); el job remoto de PR #35 pasó. La revisión local por patrones de alta confianza también resultó sin coincidencias.
- Si el escaneo remoto encuentra una credencial real, revocar/rotar con el proveedor y registrar únicamente el archivo/commit, nunca el valor. No se reescribió el historial.

## Alcance de este PR y estado de `main`

Las correcciones documentales, la limpieza de artefactos y el endurecimiento de `.env.example` están en `ray`/PR #35. `main` queda sin cambios locales ni remotos. Tras aprobar el PR, GitHub debe integrar el cambio para que `main` lo contenga. No se inspeccionó la configuración de protección de ramas; los checks exitosos no prueban por sí solos que esa regla esté activada.
