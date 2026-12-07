# ENGRAIN — Driving Trust

Para conocer el estado real del lanzamiento y sus bloqueos, consultar [la auditoría de producción](docs/PRODUCTION_AUDIT.md), [la guía de despliegue](docs/DEPLOYMENT.md) y [la lista de verificación](docs/PRODUCTION_CHECKLIST.md).

ENGRAIN reduce la incertidumbre de la compra de vehículos usados mediante un historial digital verificable, diagnósticos OBD2 y evidencia asociada a cada intervención.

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

1. Copia `backend/.env.example` como `backend/.env`, configura `DATABASE_URL` con PostgreSQL local desechable (nunca Supabase para pruebas) y ajusta los secretos JWT.
2. Instala las dependencias: `npm install`.
3. Genera el cliente de Prisma: `npm run db:generate`.
4. Crea una base local vacía y aplica las migraciones: `npm run db:migrate`.
5. Opcionalmente, carga fixtures ficticios solo en `localhost` y en una base `engrain_dev`, `engrain_test` o `engrain_demo`. En PowerShell configura `ENGRAIN_ALLOW_DEMO_SEED=true` y una `ENGRAIN_DEMO_SEED_PASSWORD` sintética de al menos 16 caracteres antes de `npm run db:seed`; el seed rechaza cualquier host remoto.
6. Inicia el servicio: `npm run dev`.

La comprobación de disponibilidad queda en `GET /api/v1/health`.

## Pruebas FWD

Ejecuta el conjunto reproducible de pruebas unitarias de backend y frontend desde la raíz:

```bash
npm test
```

El comando incluye los tests deterministas y mocks de proveedores externos. Los casos que escriben PostgreSQL quedan desactivados por defecto; para activarlos, consulta [el reporte de pruebas FWD](docs/FWD_TEST_REPORT.md) y usa exclusivamente las bases locales desechables indicadas ahí. Nunca actives estas variables apuntando a Supabase o producción. E2E de navegador requiere servidores y configuración local; se ejecuta aparte con `npm --prefix frontend run test:e2e`.

## Variables de entorno

El inventario completo de variables, sus valores de ejemplo y comentarios se mantiene en [`backend/.env.example`](backend/.env.example). Configura los secretos únicamente en el entorno del backend; no uses prefijos `VITE_` ni los copies al frontend. En producción, usa secretos JWT aleatorios distintos, una URL de base de datos Supabase, orígenes CORS HTTPS explícitos, `TRUST_PROXY_HOPS` según la topología del proxy y `PASSWORD_RESET_URL` HTTPS. Para habilitar altas de talleres, configura `WORKSHOP_SIGNUP_INVITE_SECRET` con al menos 32 caracteres aleatorios y entrega invitaciones por un canal privado. El servicio falla de forma cerrada si ese secreto no está configurado.

Los nombres cubiertos por el archivo de ejemplo son:

- Plataforma y autenticación: `NODE_ENV`, `PORT`, `TRUST_PROXY_HOPS`, `LOG_LEVEL`, `CORS_ORIGIN`, `ENABLE_SWAGGER`, `DATABASE_URL`, `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, `JWT_ACCESS_TTL`, `JWT_REFRESH_TTL`, `AUTH_RATE_LIMIT_WINDOW_MS`, `AUTH_RATE_LIMIT_MAX`, `PASSWORD_RESET_URL`, `RESEND_API_KEY`, `AUTH_EMAIL_FROM`, `WORKSHOP_SIGNUP_INVITE_SECRET`.
- IA, agentes y RAG: `AI_PROVIDER`, `AI_API_BASE_URL`, `AI_API_KEY`, `AI_MODEL`, `AI_REQUEST_TIMEOUT_MS`, `DEEPSEEK_BASE_URL`, `DEEPSEEK_API_KEY`, `DEEPSEEK_MODEL`, `DEEPSEEK_ADVANCED_MODEL`, `DEEPSEEK_EXTERNAL_DATA_MINIMIZATION_APPROVED`, `DEEPSEEK_REQUEST_TIMEOUT_MS`, `DEEPSEEK_MAX_OUTPUT_TOKENS`, `AI_AGENT_MAX_MODEL_CALLS`, `AI_AGENT_MAX_TOOL_CALLS`, `AI_AGENT_MAX_CONTEXT_CHARS`, `AI_AGENT_RATE_LIMIT_WINDOW_MS`, `AI_AGENT_RATE_LIMIT_MAX`, `RAG_MAX_CHUNKS`, `RAG_MAX_CONTEXT_CHARS`, `CLOUDFLARE_ACCOUNT_ID`, `CLOUDFLARE_WORKERS_AI_TOKEN`, `CLEF_MODEL`, `CLEF_REQUEST_TIMEOUT_MS`, `JEV_MODE`, `JEV_PROVIDER`, `TYPESAFE_API_KEY`, `TYPESAFE_MODEL`, `TYPESAFE_ENABLED`, `JEV_TIMEOUT_MS`, `JEV_MIN_CONFIDENCE`, `JEV_ROAD_RISK_THRESHOLD`, `JEV_CRITICAL_URGENCY_THRESHOLD`, `JEV_ALLOW_DEMO_FALLBACK`, `OPENROUTER_API_KEY`, `AI_GATEWAY_API_KEY`.
- Fuentes externas, pasaportes y almacenamiento: `EGOBYTES_ENABLED`, `EGOBYTES_API_KEY`, `EGOBYTES_REPORT_ENCRYPTION_KEY`, `PUBLIC_PASSPORT_URL`, `PASSPORT_PUBLIC_RATE_LIMIT_WINDOW_MS`, `PASSPORT_PUBLIC_RATE_LIMIT_MAX`, `EXTERNAL_CREDENTIAL_ENCRYPTION_KEY`, `SUPABASE_STORAGE_BUCKET`, `SUPABASE_STORAGE_SIGNED_URL_TTL_SECONDS`.

Los valores del archivo son sólo una plantilla de desarrollo. Nunca publiques archivos `.env`, claves, tokens o URLs de conexión con credenciales.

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
