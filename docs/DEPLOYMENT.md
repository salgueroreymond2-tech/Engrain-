# Despliegue de ENGRAIN

## Estado y selección de base

Revisar [PRODUCTION_AUDIT.md](PRODUCTION_AUDIT.md). El usuario ratificó conservar PostgreSQL y Supabase y pidió publicar directamente. Existe un despliegue público, pero persisten riesgos y verificaciones pendientes: ver [revisión de acceso](security/SUPABASE_ACCESS_REVIEW.md) y [PRODUCTION_CHECKLIST.md](PRODUCTION_CHECKLIST.md). No se ejecutaron migraciones productivas. Preparar staging separado, verificar un respaldo restaurable y ensayar recuperación antes de modificar la base.

## Publicación actual en Railway

- URL: https://engrain-production-api-production.up.railway.app. El entorno `production` usa `engrain-production-api`; sirve frontend y API en una sola instancia para ajustarse al límite de servicios observado. El puerto interno asignado es 8080.
- Se subió un paquete local seleccionado con el código del backend y el frontend compilado para esa URL. `backend/Dockerfile.combined` describe la imagen. El servicio se desplegó con la CLI y no tiene despliegue automático desde GitHub; los cambios locales no se publican solos. Se debe volver a compilar el frontend con `VITE_API_BASE_URL=https://engrain-production-api-production.up.railway.app/api/v1` y volver a crear el paquete revisado antes de actualizar.
- En Railway se configuraron la conexión PostgreSQL, dos claves JWT independientes, el origen CORS y la URL del pasaporte. Las claves no se documentan aquí. Storage privado no está configurado en este despliegue.
- Se verificaron la portada y `/login` en un navegador móvil, las rutas de salud, la conexión de disponibilidad con la base y el rechazo sin sesión de `/api/v1/vehicles`. No se probó login con una cuenta real, ni se completaron las pruebas de roles, restauración, Storage o aislamiento en staging.
- Las tablas de producción siguen con RLS desactivado y permisos amplios. La disponibilidad de la página no corrige esta exposición potencial; requiere atención prioritaria. La cuenta de Railway mostró un límite al crear un segundo servicio y el consumo está sujeto al plan.

## Configuración Railway y Vercel en staging

1. El usuario seleccionó reutilizar `empathetic-sparkle`; se renombró a `ENGRAIN` y se creó un entorno `staging` con el servicio `engrain-api`. La carpeta local está enlazada a producción. El servicio anterior `laboratorio-node.js` permanece sin cambios. Staging necesita un proyecto Supabase separado; no enlazar automáticamente la base de producción.
2. El servicio `engrain-api` tiene configurados `salgueroreymond2-tech/Engrain-`, la rama `ray`, raíz `/backend`, `Wait for CI`, `/api/v1/health/ready`, `NODE_ENV=production` y `ENABLE_SWAGGER=false`. El despliegue automático de staging está desactivado hasta que la rama incluya el workflow y el código revisados; `Wait for CI` por sí solo no sustituye ese requisito. Se generaron dos secretos JWT independientes para staging y se configuraron como variables selladas, sin imprimirlos ni copiarlos a producción. Railway registra Railpack como builder; su documentación indica que detecta un `Dockerfile` en la raíz, pero no se ha verificado una compilación en Railway. No hay despliegue. Railway reconoce una cuenta GitHub vinculada que coincide con la propietaria del repositorio. GitHub confirmó mediante la sesión local que el repositorio es privado. Las consultas de acceso a repositorios de la API Railway devolvieron `Not Authorized` también para un repositorio público y el servicio anterior; esto no demuestra que falte vincular la cuenta ni que ENGRAIN carezca de permisos. No se pudo verificar el acceso efectivo de la instalación Railway con la sesión local. El workflow CI y los cambios locales aún no están en el commit de la rama; revisarlos y publicarlos de forma segura primero. Configurar el resto de variables del cuadro inferior. Railway suministra `PORT`. `/health` es liveness; Railway usa readiness para promoción, no para monitoreo continuo.
3. Revisar `TRUST_PROXY_HOPS` según la cadena y configuración real de red y probar rate limiting desde distintos clientes. No usar confianza indiscriminada; los límites actuales se guardan en memoria. Mantener una réplica hasta contar con controles compartidos apropiados.
4. En Vercel conectar el repositorio revisado, seleccionar `frontend` como root y Vite como framework; el archivo `frontend/vercel.json` usa `npm run build:release`, `dist` y rewrite SPA. Configurar en Preview `VITE_API_BASE_URL=https://<host-api-staging>/api/v1`, sin secretos. Cada origen preview debe agregarse explícitamente a `CORS_ORIGIN`; no habilitar `*`. Probar acceso directo y recarga en rutas internas.
5. Configurar `PUBLIC_PASSPORT_URL=https://<host-frontend-staging>/passport` y probar QR, acceso público y revocación. Probar registro propietario, login, vehículos, permisos y mantenimientos con datos ficticios. Verificar almacenamiento privado, backups, restauración y rollback. Solo después considerar producción con secretos y recursos separados.

En staging hay dos variables no secretas y dos secretos JWT sellados; `DATABASE_URL`, `CORS_ORIGIN` y `PUBLIC_PASSPORT_URL` siguen pendientes. Referencias: [Railway healthchecks](https://docs.railway.com/deployments/healthchecks), [Railway monorepos](https://docs.railway.com/deployments/monorepo), [Vercel SPA rewrites](https://vercel.com/kb/guide/why-is-my-deployed-project-giving-404).

## Alcance validado

La arquitectura existente usa PostgreSQL administrado por Supabase. El Dockerfile combinado utiliza Node.js 22, compila TypeScript y genera ambos clientes Prisma; la imagen se compiló y arrancó en Railway. El arranque no ejecuta migraciones automáticamente: se aplican en un paso único, revisado y separado. Los limitadores en memoria requieren una sola réplica o un almacén compartido antes de escalar.

## Variables de producción

Configurar secretos en el proveedor de hosting, nunca en Git ni en `.env.example`:

| Variable | Requisito |
| --- | --- |
| `NODE_ENV` | `production` |
| `PORT` | Puerto asignado por el hosting (por defecto `3000`) |
| `TRUST_PROXY_HOPS` | `0` por defecto; ajustar sólo tras verificar el recorrido real de proxies y acceso directo |
| `DATABASE_URL` | URL PostgreSQL/Supabase con TLS; usar pooler de sesión cuando el hosting sea IPv4-only |
| `CORS_ORIGIN` | Lista separada por comas de orígenes exactos del frontend HTTPS |
| `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET` | Secretos independientes y aleatorios de 32+ caracteres |
| `ENABLE_SWAGGER` | `true` para demo, restringir o desactivar fuera de ella |
| `PUBLIC_PASSPORT_URL` | Ruta HTTPS del frontend que renderiza el pasaporte, por ejemplo `https://app.example.com/passport` |
| `PASSPORT_PUBLIC_RATE_LIMIT_WINDOW_MS`, `PASSPORT_PUBLIC_RATE_LIMIT_MAX` | Límite de enlaces públicos; predeterminado 60/15 min/IP |
| `AI_PROVIDER` | `local` para catálogo offline o `openai-compatible` |
| `AI_API_BASE_URL`, `AI_API_KEY`, `AI_MODEL` | Obligatorios sólo para proveedor de IA remoto; la clave nunca llega al cliente |

## Secuencia de despliegue

1. Configurar las variables anteriores en el entorno de producción.
2. Construir desde `backend`: `docker build -t engrain-api .`.
3. Ejecutar una instancia: `docker run --env-file .env.production -p 3000:3000 engrain-api`.
4. Tras probar respaldo y migraciones en staging, ejecutar `npm --prefix backend run prisma:deploy` una sola vez en el entorno objetivo y comprobar el resultado antes de promover la imagen. No ejecutar `migrate reset` en producción.
5. Verificar `GET /api/v1/health` y `GET /docs.json` (si Swagger está habilitado).
6. Configurar el frontend para usar `https://api.example.com/api/v1`, permitir sólo su origen en `CORS_ORIGIN` y establecer `PUBLIC_PASSPORT_URL` en su ruta de lector público.
7. Ejecutar `npm run prisma:seed` sólo en la instancia demo; no cargar cuentas ficticias en una base de producción real.

## Checklist posterior

- El health check responde `200` por HTTPS.
- `prisma migrate status` informa el esquema actualizado.
- Login, autorización de vehículo, enlace público de pasaporte y revocación se prueban con cuentas demo.
- El QR abre la ruta pública del frontend, no una URL con credenciales.
- No hay `.env`, tokens, archivos de evidencia ni logs con datos personales en la imagen.

## Almacenamiento de documentos externos

Para activar la carga documental, crea en Supabase Storage un bucket privado llamado `vehicle-external-evidence` con límite de 25 MB y MIME permitidos `application/pdf`, `image/jpeg`, `image/png` y `image/webp`. Configura `SUPABASE_URL` y `SUPABASE_SERVICE_ROLE_KEY` únicamente en el entorno del backend; no publiques el secreto ni lo incluyas en el frontend. Las rutas de descarga primero revalidan acceso del usuario y emiten URLs firmadas por 5 minutos. La carga requiere que `SUPABASE_URL` y `SUPABASE_SERVICE_ROLE_KEY` estén configurados juntos.

El backend acepta una clave secreta moderna `sb_secret_...` en `SUPABASE_SERVICE_ROLE_KEY` y la envía únicamente como `apikey`; las claves JWT antiguas conservan el encabezado Bearer. El ayudante local `backend/scripts/configure-vehicle-photo-storage.ps1` solicita la clave oculta, verifica o crea el bucket privado, prueba una imagen ficticia y configura ambas variables en Railway. No imprime la clave. Requiere la sesión de Railway y la clave secreta del proyecto correspondiente; el proyecto está fijado a la instalación ENGRAIN actual. La ejecución con dependencias simuladas no reemplaza una prueba real.

## Rollback

Si la aplicación falla, detener la promoción y volver a la imagen anterior sólo tras verificar compatibilidad del esquema. La reversión de código no revierte datos; una restauración o migración correctiva requiere respaldo, planificación y comprobación. Ver `ROLLBACK.md`.

## Staging y controles pendientes

No se detectaron credenciales ni recursos de hosting verificables desde el repositorio. Crear o reutilizar staging con base y secretos separados, verificar origen CORS, TLS y rutas de acceso antes de producción. No exponer claves mediante variables `VITE_`. El pipeline en `.github/workflows/ci.yml` no se ha ejecutado en GitHub y la protección de ramas requiere configuración en el repositorio. Consultar `PRODUCTION_CHECKLIST.md` y `DEPLOY_RESEARCH.md`.
