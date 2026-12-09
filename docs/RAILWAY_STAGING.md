# Estado de Railway para ENGRAIN

El proyecto Railway `ENGRAIN` contiene el entorno `staging` y el servicio `engrain-api`. La configuración anterior apuntaba a la rama `ray` del repositorio y a `/backend`. Para servir frontend y backend juntos se debe cambiar la raíz a `/` y usar `/backend/Dockerfile.combined`, como se detalla a continuación. No se ha verificado un despliegue activo de staging.

Ya están configuradas `NODE_ENV`, `ENABLE_SWAGGER` y dos claves JWT independientes, guardadas como secretos sellados. Sus valores no figuran en este documento ni deben compartirse en el chat.

## Configuración confirmada por el usuario el 9 de diciembre de 2026

El usuario confirmó que existe el proyecto Supabase separado **engrain staging**, guardó su conexión como `DATABASE_URL` en Railway **staging** y generó el dominio público **engrain-api-staging.up.railway.app**. Esto confirma la configuración declarada, no una conexión exitosa ni migraciones ejecutadas. No se leyó la conexión ni se modificó producción.

Agregar estas variables únicamente a `staging/engrain-api`:

| Nombre | Valor |
| --- | --- |
| `NODE_ENV` | `production` (mantener) |
| `PORT` | `3000` |
| `TRUST_PROXY_HOPS` | `1` |
| `CORS_ORIGIN` | `https://engrain-api-staging.up.railway.app` |
| `PUBLIC_PASSPORT_URL` | `https://engrain-api-staging.up.railway.app/passport` |
| `VITE_API_BASE_URL` | `https://engrain-api-staging.up.railway.app/api/v1` |

`VITE_API_BASE_URL` es pública y se utiliza durante la compilación del frontend. Nunca colocar secretos en variables `VITE_`. Mantener los dos secretos JWT distintos y exclusivos de staging. `NODE_ENV=production` activa las protecciones del servidor; no selecciona la base de datos ni el entorno Railway.

Configuración objetivo del servicio, pendiente de aplicar/verificar en Railway:

- Source: repositorio ENGRAIN, rama `ray`.
- Root Directory: `/` para que Docker pueda copiar `frontend/` y `backend/`.
- Builder: Dockerfile; Dockerfile Path: `/backend/Dockerfile.combined`.
- Start Command: sin sobreescribir el `CMD` del Dockerfile.
- Pre-deploy Command: `npm run prisma:deploy`, **solo en este servicio de staging y después de verificar el destino aislado**. La imagen combinada incluye `prisma.config.ts` para que Prisma encuentre `DATABASE_URL` y las migraciones.
- Healthcheck Path: `/api/v1/health/ready`.
- Dominio público: puerto de destino `3000`, igual a `PORT`.

No ejecutar seeds, `prisma migrate dev` ni `prisma migrate reset` durante el despliegue. Las migraciones usan `prisma migrate deploy`; revisar su resultado antes de probar registro/login. Un fallo de TLS debe corregirse con el certificado correspondiente, conservando la validación TLS; no usar `rejectUnauthorized=false` ni desactivar TLS. El frontend de staging solo debe llamar a la API de staging.

## Verificaciones pendientes después del despliegue

- Build y pre-deploy completados sin errores; migraciones aplicadas a **engrain staging**.
- `GET https://engrain-api-staging.up.railway.app/api/v1/health/ready` devuelve disponibilidad real de la base.
- Portada y `/login` cargan; recargar rutas internas funciona.
- Las llamadas del navegador usan el dominio staging, no producción.
- Pruebas con datos sintéticos de registro/login, roles, aislamiento, persistencia y n8n.
- RLS/Data API, Storage privado y restauración de respaldo siguen pendientes de verificación específica.

## Antecedentes y criterios de aislamiento

1. Los proyectos Supabase `Engrain` y el proyecto con tablas de gastos pertenecen a aplicaciones existentes; no utilizarlos para pruebas ni ejecutar migraciones contra ellos como parte de este procedimiento.
2. Mantener `DATABASE_URL` de **engrain staging** exclusivamente en el entorno de pruebas. La contraseña y la conexión no se comparten en el chat, repositorio ni variables `VITE_`.
3. Comprobar el acceso de Railway al repositorio, la rama `ray`, CI y la construcción de la imagen combinada antes de habilitar despliegues automáticos. Las pruebas locales no demuestran un build satisfactorio en Railway.
4. Probar permisos, almacenamiento y restauración en staging; una conexión PostgreSQL exitosa no verifica por sí sola Data API, RLS ni Storage.

Para requisitos completos y recuperación, consultar [DEPLOYMENT.md](DEPLOYMENT.md), [PRODUCTION_CHECKLIST.md](PRODUCTION_CHECKLIST.md) y [ROLLBACK.md](ROLLBACK.md).
