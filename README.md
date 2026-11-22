# ENGRAIN — Driving Trust

ENGRAIN reduce la incertidumbre de la compra de vehículos usados mediante un historial digital verificable, diagnósticos OBD2 y evidencia asociada a cada intervención.

## MVP

- API REST versionada en `/api/v1`.
- Autenticación JWT y autorización basada en roles.
- Gestión inicial de usuarios y vehículos con PostgreSQL (Supabase) y Prisma.
- Módulos delimitados para talleres, órdenes, mantenimientos, evidencias, diagnósticos, IA, notificaciones y pasaportes.
- Eventos Socket.IO preparados para notificaciones en tiempo real.
- Swagger disponible en `/docs` y especificación JSON en `/docs.json`.

## Inicio rápido

1. Copia `backend/.env.example` como `backend/.env`, usa la URL PostgreSQL de Supabase en `DATABASE_URL` y ajusta los secretos JWT.
2. Instala las dependencias: `npm install`.
3. Genera el cliente de Prisma: `npm run db:generate`.
4. Crea la base de datos y aplica la migración versionada: `npm run db:migrate`.
5. Carga datos ficticios: `npm run db:seed`.
6. Inicia el servicio: `npm run dev`.

La comprobación de disponibilidad queda en `GET /api/v1/health`.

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

## Engrain Vehicle Triage

El backend incluye un servicio de triage que usa el SDK oficial `@typesafe-ai/sdk` y `jev-latest` para clasificar reportes mediante `choice`, `score` y `noul`. Requiere Node.js 22 o superior. Configura `TYPESAFE_API_KEY` sólo en `backend/.env`; nunca la agregues al frontend. Para llamadas reales se requieren además `TYPESAFE_ENABLED=true` y aprobación `ACTIVE` del modelo en Trust Center. Sin esas condiciones, ante fallos, reportes simulados o señales de prompt injection, se usa fallback local con revisión humana pendiente.

Las reglas de seguridad son deterministas y prevalecen sobre urgencias más bajas propuestas por el modelo. Las probabilidades se conservan, incluidos scores fraccionarios. Jev no certifica diagnóstico, reparación ni seguridad vial. Consulta [`docs/API_CONTRACT.md`](docs/API_CONTRACT.md) y `GET /docs` para el contrato del frontend.
