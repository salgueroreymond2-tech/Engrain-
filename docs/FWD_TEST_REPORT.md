# ENGRAIN — reporte de pruebas FWD

## Comando reproducible

Desde la raíz del repositorio:

```bash
npm test
```

Este comando ejecuta Vitest backend y frontend con las versiones y configuración que ya están instaladas. No contacta servicios externos ni una base de datos. Las integraciones HTTP externas usan `fetch` mockeado en pruebas unitarias; esas pruebas verifican transformación, validación y manejo de errores, pero no sustituyen una comprobación live del proveedor.

## Resultado de la ejecución

Resultado actual registrado para este cambio: **backend 348 aprobadas, 0 fallidas, 17 omitidas**; **frontend 78 aprobadas, 0 fallidas, 0 omitidas**. Total: **443 pruebas**, 426 aprobadas y 17 omitidas; no hubo fallos. El runner reportó 77 archivos de prueba backend (74 completados y 3 suites de integración omitidas) y 35 archivos frontend.

Las 17 omisiones no son pruebas rotas ni errores de configuración: son tres grupos de integración persistente, condicionados explícitamente por variables `RUN_*` para no escribir datos en una base remota por accidente. Su detalle está en la siguiente sección.

La cobertura porcentual no se informa: `@vitest/coverage-v8` y `@vitest/coverage-istanbul` no están instalados. No se añadió otro framework ni proveedor de cobertura para este cambio.

## Revisión de las pruebas omitidas

| Cantidad | Suite | Motivo / condición | Base aislada exigida |
| ---: | --- | --- | --- |
| 15 | `backend/src/integration.supabase.test.ts` (nombre histórico; prueba PostgreSQL seeded) | Requiere `RUN_INTEGRATION_TESTS=true` y cuentas seed sintéticas para recorridos de auth, grants, historial, evidencias, pasaporte, proveedores, RAG, decisiones, triage, catálogo, estudios y agentes. | Loopback PostgreSQL `engrain_test`; definir `ENGRAIN_DEMO_SEED_PASSWORD` igual al usar el seed local. |
| 1 | `backend/src/modules/diagnostics/diagnostic-share.integration.test.ts` | Requiere `RUN_SHARE_DB_TESTS=true`; valida aislamiento de taller/diagnóstico con transacción que revierte sus fixtures. | Loopback PostgreSQL `engrain_test`. |
| 1 | `backend/src/modules/vehicles/vehicle-identification.integration.test.ts` | Requiere `RUN_VEHICLE_ID_DB_TESTS=true`; crea usuarios y vehículos ficticios y prueba VIN opcional/IDOR. | Loopback PostgreSQL desechable `engrain_vin_test`. |

Los tres grupos ahora validan el protocolo, host loopback y nombre exacto de base **antes de ejecutar consultas**. Si la URL apunta a Supabase, otro host remoto o una base distinta, el grupo falla cerrado y no intenta conectarse. El resto de pruebas se puede ejecutar con `npm test` sin `DATABASE_URL`.

Los 15 casos PostgreSQL sembrados son: login con grants de taller e IDOR; declaración de mantenimiento frente a evidencia/disputas/inspección; procedencia y concurrencia del kilometraje; diagnóstico OBD2 simulado; pasaporte con QR, expiración y revocación; traspaso digital ficticio; autorización/procedencia de consultas externas; RAG con fuentes autorizadas; auditoría de decisión determinista; fallback Jev y revisión humana; Trust Center y prompt injection; catálogo público e importación administrativa; estudio por placa y secciones autorizadas en pasaporte; bloqueo de simulaciones para propietarios; y chat multiagente con citas y denegación a usuario ajeno. Se mantienen fuera del comando general porque necesitan cuentas/estado seed y escriben registros persistentes en PostgreSQL.

Para preparar la base de 14 integraciones, configura `DATABASE_URL` hacia la base local `engrain_test`, aplica migraciones sobre esa base vacía y carga únicamente fixtures ficticios mediante el seed protegido. Después, en PowerShell:

```powershell
$env:RUN_INTEGRATION_TESTS = "true"
$env:ENGRAIN_DEMO_SEED_PASSWORD = "<contraseña sintética de 16 caracteres o más>"
npm --prefix backend run test -- src/integration.supabase.test.ts
Remove-Item Env:RUN_INTEGRATION_TESTS
```

Para los otros dos grupos, configura una URL loopback para el nombre exacto de la base exigido, activa solo la variable correspondiente y ejecuta solo el archivo de suite. No habilites estos grupos contra Supabase o producción.

## Matriz de áreas y evidencia de tests

| Área | Cobertura localizada |
| --- | --- |
| Middleware de autenticación y sesiones | `backend/src/modules/auth/auth.security.test.ts`, `backend/src/shared/security/tokens.test.ts`, `backend/src/app.test.ts`: sesión revocada, rol actual, rotación concurrente, firma/algoritmo/expiración y rutas protegidas. |
| Middleware de validación | `backend/src/middlewares/validate.test.ts`, `backend/src/modules/auth/auth.schemas.test.ts`, suites de VIN, recepción, catálogo y work orders: sobre 422, transformaciones Zod, cuerpos estrictos y entradas inválidas. |
| Roles y aislamiento | `backend/src/modules/organizations/organization.service.test.ts`, `backend/src/modules/vehicles/vehicle-access.policy.test.ts`, `backend/src/modules/work-orders/work-order.controller.test.ts`, `backend/src/modules/admin/admin.service.test.ts`, `backend/src/modules/agents/agent.execution.test.ts`: roles, membresías, grants y acceso a recursos/organizaciones ajenos. |
| Controladores principales | `backend/src/app.test.ts`, `backend/src/modules/work-orders/work-order.controller.test.ts`, `backend/src/modules/maintenances/maintenance.controller.test.ts`, `backend/src/modules/external-data/vpic-vin.controller.test.ts` y `egobytes-report.controller.test.ts`. |
| Servicios de negocio y relaciones | `backend/src/modules/trust/trust.service.test.ts`, work orders, mantenimientos, transferencias, vehículos, taller y cobertura: cierre de orden, una sola intervención vinculada, persistencia de evidencia vía transacción, auditoría y reglas de consistencia. |
| Agentes de IA | `backend/src/modules/agents/*.test.ts`, `backend/src/modules/ai/ai.provider.test.ts`, `backend/src/modules/agents/deepseek.provider.test.ts`, `backend/src/modules/vehicle-triage/*.test.ts`: permisos, minimización, herramientas de solo lectura, inyección, límites y fallos/timeouts de proveedor. |
| Integraciones API | `backend/src/modules/external-data/**/*.test.ts`, `backend/src/modules/decisions/*.test.ts`: mocks de timeout, HTTP inválido, respuesta vacía, normalización y redacción. No equivalen a una llamada real a cada institución. |
| Gobernanza | `backend/src/modules/governance/privacy.service.test.ts`, autenticación/registro y suites de automation: aceptación, permisos, reautenticación, solicitudes, exportación, revisión y dry-run no destructivo. |
| Interfaz | 78 pruebas frontend Vitest; componentes de agentes, scanner, pasaporte, centro de privacidad, autenticación/rutas y servicios. Las suites Playwright E2E están en `frontend/e2e/` y requieren navegador/servidores; no forman parte de `npm test`. |

## Límites de lo verificado

- `npm test` usa mocks para fronteras de proveedor y adaptadores de persistencia en las suites unitarias; no demuestra disponibilidad live de DeepSeek, Egobytes, INS, Supabase o n8n.
- Los 17 casos de integración con base no se ejecutaron en este entorno porque no hay PostgreSQL local/Docker configurado. La ausencia está declarada, no se cuenta como éxito.
- Playwright E2E no se ejecutó en este cambio. Ejecutar `npm --prefix frontend run test:e2e` con su navegador y servidores locales configurados.
- Para observar una respuesta real del endpoint vPIC existe `npm --prefix backend run verify:vpic-live`; es una verificación externa opcional y no forma parte del comando seguro offline `npm test`.
