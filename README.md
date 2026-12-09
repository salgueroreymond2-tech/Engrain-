# ENGRAIN — Driving Trust

Para conocer el estado real del lanzamiento y sus bloqueos, consultar [la auditoría de producción](docs/PRODUCTION_AUDIT.md), [la guía de despliegue](docs/DEPLOYMENT.md) y [la lista de verificación](docs/PRODUCTION_CHECKLIST.md).

ENGRAIN reduce la incertidumbre de la compra de vehículos usados mediante un historial digital verificable, diagnósticos OBD2 y evidencia asociada a cada intervención.

## Arquitectura y stack

ENGRAIN es un monolito modular con una API REST versionada; no crea un servicio por cada dominio. El flujo principal es:

```text
React / Vite (web y Capacitor Android)
                 │ HTTPS /api/v1
                 ▼
Express / TypeScript ── módulos de negocio, auth y agentes
                 │ Prisma
                 ▼
       PostgreSQL administrado por Supabase
```

Integraciones externas opcionales son llamadas desde el backend. n8n se conecta a endpoints internos mediante una credencial de servicio configurada por el operador; no contiene lógica autoritativa de datos.

Stack: Node.js 22+, TypeScript, React 18, Vite, Express 5, Prisma 7, PostgreSQL/Supabase, Vitest, Playwright y Capacitor para Android.

## MVP

- API REST versionada en `/api/v1`.
- Autenticación JWT y autorización basada en roles.
- Gestión inicial de usuarios y vehículos con PostgreSQL (Supabase) y Prisma.
- Módulos delimitados para talleres, órdenes, mantenimientos, evidencias, diagnósticos, IA, notificaciones y pasaportes.
- Eventos Socket.IO preparados para notificaciones en tiempo real.
- Swagger disponible en `/docs` y especificación JSON en `/docs.json`.

## Experiencia ENGRAIN

La aplicación web incluye garaje con registro guiado de cinco pasos, ficha de color, foto privada opcional y pasaporte con enlace/QR real. ENGRAIN 8.0 conserva la identidad Oliva Sofisticado solicitada para sus cambios. Revisa [`docs/UX_AUDIT.md`](docs/UX_AUDIT.md), [`docs/FRONTEND_PROGRESS.md`](docs/FRONTEND_PROGRESS.md) y el [sistema de diseño](docs/DESIGN_SYSTEM.md) para distinguir lo implementado de las verificaciones pendientes.

Para verlo localmente, inicia backend con `npm run dev` y frontend con `npm --prefix frontend run dev`; abre el dashboard en `/owner` y el formulario en `/owner/garage`. La persistencia de color/foto requiere aplicar la migración del entorno antes de probar contra Supabase. No se aplicó una migración remota en esta iteración.

## Inicio rápido

Requisitos: Node.js 22 o superior y npm. El backend exige Node 22 por el SDK de Jev.

1. Copia `backend/.env.example` a `backend/.env`; conserva `DATABASE_URL` en una instancia local desechable y reemplaza los secretos de desarrollo por valores locales. El ejemplo no contiene credenciales productivas.
2. Instala cada paquete: `npm install`, `npm ci --prefix backend` y `npm ci --prefix frontend`.
3. Valida y genera el cliente Prisma: `npm run db:validate` y `npm run db:generate`. La configuración de Prisma está en `backend/prisma.config.ts`, el modelo en `backend/prisma/schema.prisma` y las migraciones en `backend/prisma/migrations/`.
4. Crea una base local vacía y aplica las migraciones: `npm run db:migrate`. No uses `migrate dev` contra Supabase o producción.
5. Opcionalmente, carga fixtures ficticios solo en `localhost` y en una base `engrain_dev`, `engrain_test` o `engrain_demo`. En PowerShell configura `ENGRAIN_ALLOW_DEMO_SEED=true` y `ENGRAIN_DEMO_SEED_PASSWORD` sintética de al menos 16 caracteres antes de `npm run db:seed`; el seed rechaza hosts remotos.
6. Inicia backend con `npm run dev` y frontend con `npm --prefix frontend run dev`.

La comprobación de disponibilidad queda en `GET /api/v1/health`.

Comandos habituales: backend `npm run build` y `npm run test:backend`; frontend `npm --prefix frontend run build`, `npm --prefix frontend run lint` y `npm --prefix frontend test`.

## Pruebas FWD

Ejecuta el conjunto reproducible de pruebas unitarias de backend y frontend desde la raíz:

```bash
npm test
```

El comando incluye los tests deterministas y mocks de proveedores externos. Los casos que escriben PostgreSQL quedan desactivados por defecto; para activarlos, consulta [el reporte de pruebas FWD](docs/FWD_TEST_REPORT.md) y usa exclusivamente las bases locales desechables indicadas ahí. Nunca actives estas variables apuntando a Supabase o producción. E2E de navegador requiere servidores y configuración local; se ejecuta aparte con `npm --prefix frontend run test:e2e`.

## Variables de entorno

El listado comentado y sin secretos está en [`backend/.env.example`](backend/.env.example); `backend/src/config/env.ts` valida nombres, formatos y valores por defecto. Producción necesita `NODE_ENV`, `DATABASE_URL`, `CORS_ORIGIN`, `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET` y un `PUBLIC_PASSPORT_URL` HTTPS. Configura `TRUST_PROXY_HOPS` según la topología real.

Las integraciones activan variables por separado: IA usa `DEEPSEEK_API_KEY` (o la clave del proveedor seleccionado); almacenamiento privado requiere conjuntamente `SUPABASE_URL` y `SUPABASE_SERVICE_ROLE_KEY`; correo de recuperación requiere `RESEND_API_KEY`, `AUTH_EMAIL_FROM` y `PASSWORD_RESET_URL`; automatizaciones n8n requieren `N8N_WORKFLOW_API_KEY`; Egobytes requiere autorización, `EGOBYTES_API_KEY` y su clave de cifrado persistente. Mantén todas las claves sólo en el entorno del backend. No uses prefijos `VITE_` para secretos ni publiques archivos `.env` o URLs de conexión con credenciales.

## Estructura

```text
backend/
  prisma/              esquema y migraciones PostgreSQL
  src/
    config/            entorno y configuración
    docs/              OpenAPI/Swagger
    lib/               clientes de infraestructura
    middlewares/       autenticación, validación y errores
    modules/           dominios del producto
    shared/            tipos, errores y utilidades reutilizables
```

Consulta la documentación de producto, arquitectura, datos, seguridad y contrato en [`docs/`](docs/PROJECT_CONTEXT.md).

Para configurar e importar los flujos n8n, consulta [`n8n/README.md`](n8n/README.md) y [`docs/N8N_WORKFLOWS.md`](docs/N8N_WORKFLOWS.md). Los exports no llevan credenciales y permanecen inactivos hasta configurar el endpoint HTTPS y la credencial dentro de tu instancia n8n.

El simulador integrado de ENGRAIN Scanner está en `/owner/diagnostics`. No conecta hardware y sólo permite guardar escenarios en vehículos marcados como demostración. Para límites, permisos y pruebas, consulta [`docs/SCANNER.md`](docs/SCANNER.md); para seguridad y preparación de producción, consulta [`docs/OWASP_2025.md`](docs/OWASP_2025.md) y [`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md).

## Integración Jev — System One

Engrain usa el modelo probabilístico de decisiones Jev para clasificar reportes y ayudar a priorizar una revisión humana. Una decisión tipada ejecuta varias preguntas sobre el mismo reporte: `choice` elige una categoría, `score` puntúa una escala ordinal y `noul` estima la probabilidad de una respuesta sí/no. Jev no es un diagnóstico mecánico certificado y no confirma reparaciones ni seguridad vial.

### Instalación y configuración

Requiere Node.js 22 o superior y el SDK oficial `@typesafe-ai/sdk` (ya declarado en `backend/package.json`). Copia el archivo de ejemplo y configura la clave sólo en el backend:

```powershell
Copy-Item backend/.env.example backend/.env
# Edita backend/.env y define TYPESAFE_API_KEY con tu clave privada
```

Configuración principal:

```dotenv
JEV_MODE=auto
JEV_PROVIDER=typesafe
TYPESAFE_API_KEY=
TYPESAFE_MODEL=jev-latest
JEV_TIMEOUT_MS=5000
JEV_MIN_CONFIDENCE=0.75
JEV_ROAD_RISK_THRESHOLD=0.80
JEV_CRITICAL_URGENCY_THRESHOLD=0.65
JEV_ALLOW_DEMO_FALLBACK=true
```

El modelo TypeSafe debe estar aprobado como `ACTIVE` por `SUPER_ADMIN` en Trust Center antes de una solicitud real. Tener una clave configurada no demuestra que la API esté disponible. `GET /api/v1/ai/jev/status` muestra configuración no sensible y `NOT_CHECKED` hasta que haya una llamada real observada; no contacta al proveedor.

### Modos de ejecución

| Configuración | Comportamiento |
| --- | --- |
| `JEV_MODE=auto` | La protección de privacidad bloquea temporalmente Jev real; usa reglas locales únicamente cuando `JEV_ALLOW_DEMO_FALLBACK=true`. |
| `JEV_MODE=real` | No sustituye una respuesta Jev por demo. Si falta configuración o Jev falla, devuelve `unavailable`, conserva el reporte y lo deja para revisión manual. |
| `JEV_MODE=demo` | No hace llamadas externas; usa reglas locales deterministas. |

En producción el modo predeterminado es `real` y el fallback queda deshabilitado por defecto. Para publicar una demo, habilita el fallback explícitamente y muestra la etiqueta del resultado. El motor local no inventa `confidence`, `probabilities`, scores ni uso de tokens; esos campos llegan como `null`.

### Prueba local

Inicia la API con `JEV_MODE=demo` (o deja `auto` sin clave en desarrollo), autentícate y guarda el token en `$env:ENGRAIN_TOKEN`:

```powershell
curl.exe -X POST http://localhost:3000/api/v1/triage-vehicular `
  -H "Authorization: Bearer $env:ENGRAIN_TOKEN" `
  -H "Content-Type: application/json" `
  -d '{"descripcionProblema":"Necesito cambio de aceite y filtros","tipoVehiculo":"automóvil","origenReporte":"PROPIETARIO"}'
```

La respuesta muestra `execution.mode`, `execution.provider`, `execution.modeReason`, `execution.fallbackSuppressed` e `execution.isSimulated`. Para demo se verá `demo`, `local-rules` y `isSimulated: true`, además de `demoRuleId`. La protección de privacidad bloquea actualmente llamadas reales a Jev; si el fallback está apagado, `unavailable` deja el reporte para revisión sin inventar una clasificación. Todos los resultados exigen revisión humana.

OpenRouter y Vercel AI Gateway quedan como opciones futuras. Sus claves (`OPENROUTER_API_KEY` y `AI_GATEWAY_API_KEY`) son distintas y todavía no hay adaptadores activos; no se aceptan como credenciales de TypeSafe ni se reportan como proveedores disponibles. DeepSeek y los agentes existentes mantienen su flujo independiente.

La referencia completa está en [`docs/API_CONTRACT.md`](docs/API_CONTRACT.md), Swagger en `/docs` y el estado de validación en [`docs/BACKEND_PROGRESS.md`](docs/BACKEND_PROGRESS.md).

## Despliegue y límites conocidos

La integración contextual de los nueve perfiles de IA existentes se documenta en [AI Agents 2.0](docs/AI_AGENTS_2_0.md). Incluye AG-04 preventivo dentro de Mi Garaje/Mantenimiento, activadores transaccionales, tareas persistentes, permisos vigentes, límites de consumo y capturas sintéticas de interfaz. Reutiliza PostgreSQL y las tablas actuales; no requiere una nueva migración. La explicación externa mantiene las condiciones de DeepSeek y Trust Center. Las pruebas locales no demuestran ocho ejecuciones reales en Supabase.

La guía de despliegue y Railway está en [`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md) y [`docs/RAILWAY_STAGING.md`](docs/RAILWAY_STAGING.md). El pipeline de GitHub Actions está en `.github/workflows/ci.yml`; la presencia del workflow no confirma que las reglas de protección de ramas estén activadas en GitHub. El estado de ramas, referencias de PR y límites de la auditoría está documentado en [`docs/FWD_REPOSITORY_AUDIT.md`](docs/FWD_REPOSITORY_AUDIT.md).

El scanner físico requiere hardware compatible; el simulador está identificado como simulado. Las consultas de INS, Dekra, Cosevi y Hacienda dependen de autorización/API oficial y varias permanecen manuales. Jev y DeepSeek dependen de aprobación, credenciales y disponibilidad del proveedor. Las integraciones PostgreSQL y de proveedores requieren ejecución real con datos y cuentas autorizadas; las pruebas con dobles no acreditan disponibilidad en producción. Consulta [`docs/FWD_TEST_REPORT.md`](docs/FWD_TEST_REPORT.md) para pruebas generales y [`docs/AI_AGENTS_2_0.md`](docs/AI_AGENTS_2_0.md) para la validación específica de esta entrega.
