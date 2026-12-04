# ENGRAIN 7.0 — auditoría inicial

Estado al inicio de la implementación. Este documento distingue código existente de funcionamiento comprobado: la presencia de código, configuración o pruebas unitarias no demuestra una integración externa activa.

## Arquitectura existente

- Monolito Node.js/Express y TypeScript; React, Vite, Tailwind y TypeScript en frontend. API versionada bajo `/api/v1`, JWT, Prisma, Zod y Swagger.
- La base real configurada es PostgreSQL en Supabase; el esquema y 21 migraciones son PostgreSQL. El RAG usa SQL y búsqueda de texto específicos de PostgreSQL. El usuario confirmó que ENGRAIN 7.0 mantendrá PostgreSQL y Supabase.
- Hay organizaciones, membresías, vehículos, talleres, órdenes, mantenimientos, evidencias, documentos y fragmentos RAG, conversaciones, auditoría y modelos de gobernanza. `ServiceEvidence` puede representar una factura como evidencia, pero no equivale a un módulo contable.
- No se identificaron en el esquema modelos dedicados para citas, proveedores, compras, facturas de proveedor, pagos, conciliación, inventario, tareas, aprobaciones, correo o ejecución de workflows. Las necesidades exactas deben diseñarse por flujo, evitando duplicar entidades.
- `/notifications` responde 501: existe el límite de recurso, no un sistema operativo de recordatorios.

## Agentes e integraciones

El registro actual contiene seis especialistas: `vehicle-diagnostic`, `maintenance`, `vehicle-history`, `vehicle-research`, `workshop-assistant` y `vehicle-purchase-advisor`. Hay catálogo filtrado por rol, selección de intención, herramientas de lectura autorizadas, límites, citas, validación y pruebas unitarias. No se encontraron los identificadores AG-01 a AG-12 en el catálogo; asignarles equivalencias sin una fuente sería inventarlas. No se verificó en esta auditoría una ejecución real de cada especialista o de DeepSeek.

Hay adaptador DeepSeek y RAG para documentos autorizados; credenciales configuradas no demuestran disponibilidad real. La implementación Jev usa el SDK oficial y exige los controles de modo y aprobación definidos en `AGENTS.md`. Las integraciones de IA conservan herramientas de lectura y minimización de datos: los actos humanos confirmados deben pasar por servicios normales autorizados, no por herramientas de escritura del modelo.

No se encontraron exportaciones n8n ni referencias verificables a WF-01 a WF-06 en el repositorio inspeccionado. El usuario indicó que deben generarse. Se detectó un comando n8n instalado localmente, sin verificar versión, instancia, credenciales ni ejecución. No hay evidencia de ejecución real de WF-01 a WF-11.

## Riesgos y dependencias

- La elección de base afecta migraciones, recuperación documental, operación y preservación de datos. No ejecutar cambios de motor ni de esquema remoto sin planificación y autorización correspondiente.
- AG-13 a AG-28 dependen en distintos grados de entidades y procesos ausentes. Deben construirse flujos completos con aislamiento por organización, permisos comprobados en servidor, auditoría, validación y revisión humana.
- Correo y comunicaciones requieren conexión externa autorizada, consentimiento y configuración; n8n requiere infraestructura y credenciales. Deben mostrarse como no configurados hasta verificar cada integración.
- Documentos y RAG empresarial requieren permisos y versiones por organización, aislamiento antes de recuperar y controles de información personal e inyección. El RAG existente admite fuentes de plataforma; no asumir que satisface el requisito de exclusividad empresarial.
- Recepción, agenda, facturación, pagos y compras requieren reglas deterministas y pruebas de concurrencia y autorización; el modelo no determina importes ni ejecuta decisiones sensibles.
- No se han determinado aún nuevas dependencias: primero se evaluarán las bibliotecas existentes y las necesidades de cada flujo.

## Plan

1. Conservar PostgreSQL y generar AG-01–AG-12 y WF-01–WF-06 sin reemplazar los especialistas existentes.
2. Definir contratos y registro de capacidades con estados reales, permisos y auditoría reutilizando el módulo `agents` y la gobernanza existentes.
3. Implementar flujos verticales por dominio, con migraciones versionadas para el motor confirmado, controles multiempresa y pruebas; integrar interfaz con el contrato vigente.
4. Integrar Office AI y workflows n8n únicamente con infraestructura y permisos verificados; documentar las funciones no configuradas.
5. Ejecutar typecheck, pruebas y compilaciones aplicables; documentar resultados reales y diferencias de esquema, sin modificar el diagrama académico.

Este informe no declara completos AG-13 a AG-28 ni los workflows nuevos. AG-13 cuenta con un primer flujo determinista de recepción revisable; clasificación inteligente, adjuntos y los demás requisitos todavía no están implementados.

## Línea base de pruebas

Se ejecutó `npm --prefix backend run test`: 137 pruebas aprobadas y 15 pruebas de integración con Supabase omitidas. Esto no verifica los proveedores externos, n8n ni los flujos nuevos.
