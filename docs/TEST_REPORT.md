# Reporte de pruebas — ENGRAIN

## Actualización ENGRAIN 8.0 — 27 de noviembre de 2026

- Pruebas completas del backend: 178 aprobadas y 15 escenarios Supabase omitidos. Después se añadieron y aprobaron dos comprobaciones adicionales de acceso al scanner en una ejecución focalizada de 19 pruebas. Incluyen simulación, procedencia, autorización, reintentos y AES-GCM.
- Pruebas completas del frontend: 24 aprobadas con dos workers, incluidos simulador y panel. Una primera ejecución muy paralela agotó el tiempo de dos pruebas; con dos workers la suite pasó. Chromium comprobó el flujo demo y generó `engrain8-scanner-demo.png`; no se ha probado hardware físico.
- Compilaciones de backend y frontend realizadas localmente. Vite advierte de un chunk superior a 500 kB.
- `npm audit --package-lock-only --omit=dev --audit-level=high`: raíz sin vulnerabilidades reportadas; backend informó 5 vulnerabilidades altas en dependencias transitivas de Prisma, relacionadas con [deepmerge-ts](https://github.com/advisories/GHSA-ggr8-5vv4-36mx) y [effect](https://github.com/advisories/GHSA-7589-6fvf-x4pw); npm no ofreció corrección automática. Frontend informó 1 alta en [Zod](https://github.com/advisories/GHSA-mrhx-c7xc-m3w5) y 2 moderadas en React Router, incluida [redirección abierta](https://github.com/advisories/GHSA-wrjc-x8rr-h8h6). La explotación real no se comprobó y los avisos requieren análisis; no se aplicaron actualizaciones principales automáticas.
- `npm ci --dry-run --ignore-scripts` aceptó los lockfiles de raíz, frontend y backend; no equivale a una instalación limpia completa. El daemon Docker no estaba disponible. CI/GitHub, Supabase real, restauración, servicios externos, n8n y conexiones BLE no se verificaron en esta iteración. Las pruebas con mocks no sustituyen una prueba de bloqueo concurrente en PostgreSQL.

## Ajuste de fondo grafito según captura — 22 de noviembre de 2026

Esta sección conserva resultados históricos del 22 de noviembre; la actualización más reciente figura arriba.

| Comprobación | Resultado |
| --- | --- |
| Build backend TypeScript | Aprobado con `npm --prefix backend run build`. |
| Pruebas backend | 137 aprobadas; 15 escenarios Supabase omitidos en la ejecución normal. 34 archivos pasaron y el archivo de integración de Supabase quedó omitido. |
| Build frontend | Aprobado con `npm --prefix frontend run build` después de corregir una búsqueda que asumía que las placas nunca son nulas. Vite muestra una advertencia de chunk de más de 500 kB. |
| Pruebas unitarias frontend | 11 aprobadas en 6 archivos. JSDOM no implementa `HTMLCanvasElement.getContext()`; esto no valida la decodificación física de un QR. |
| Pruebas E2E frontend | Las 9 pruebas finalizaron marcadas como aprobadas en Chrome local: accesibilidad axe en cinco vistas, tema grafito, preferencias por teclado y responsive entre 320 y 1440 px. El proceso Playwright no cerró limpiamente su servidor Vite y hubo que interrumpir el runner tras mostrarse los 9 resultados aprobados. |
| Prisma | Cliente principal y cliente de runtime de Service Verification generados localmente. No se ejecutaron migraciones contra Supabase. |
| Storage privado de fotos | Código de autorización, validación MIME/contenido, tamaño, SHA-256 y URLs firmadas implementado. No se probó una carga real a Supabase Storage. |
| Pasaporte QR | Generación, copia y descarga están implementadas en la interfaz y la ruta pública está integrada. No se hizo una decodificación E2E de la imagen ni prueba desde un segundo teléfono/dominio. |
| Inspección visual | La captura adjunta se utilizó para fijar los tonos de fondo, sidebar y tarjeta. No se generó una comparación antes/después descargable. |

La gráfica del panel de taller ahora se calcula desde órdenes cargadas; retiré cifras y vehículos de ejemplo presentados como actividad real. El banner de demostración sólo aparece con el modo demo explícito. Las vistas de diagnóstico consultan el historial autorizado del vehículo y distinguen datos simulados; no muestran métricas o estados mecánicos ficticios como lecturas reales. Las variantes del logo se regeneraron a partir del PNG original y el parallax conserva sus imágenes al capturar y recorrer la página.

Pendiente antes de despliegue: aplicar la migración aditiva `backend/prisma/migrations/20261122170000_vehicle_photo_color` en el entorno elegido y probar ahí el upload/lectura/borrado de Storage, así como el enlace QR en HTTPS. Esta iteración conserva Supabase/PostgreSQL; no se conecta ni migra a MySQL.

## Resultados históricos

Los registros de abajo pertenecen a ejecuciones anteriores y no representan pruebas de esta iteración.

Fecha: 21 de noviembre de 2026.

Suite unitaria final: 17 archivos aprobados, 42 pruebas aprobadas y 9 escenarios de Supabase omitidos por defecto. El archivo de integracion se habilito expresamente despues de aplicar migracion/seed y aprobo 9/9. La comprobacion final de `prisma generate` no pudo reemplazar el DLL de query engine (`EPERM`, otro proceso Node lo mantenia cargado); el cliente generado actual paso TypeScript build y la integracion remota. `prisma validate`, migracion, seed y conteos agregados fueron exitosos.

Actualizacion final del catalogo ampliado: se volvio a ejecutar el seed y el archivo de integracion tras agregar fuentes/modelos Honda, Kia, Chery, Geely, Suzuki y Nissan. Seed idempotente exitoso; 9/9 pruebas Supabase aprobadas en 128.77 s; conteos verificados: 9 fuentes, 8 marcas, 90 modelos, 24 años, 6 trims, 16 especificaciones, 6 carrocerias, 9 combustibles, 0 imagenes. No es una medida de cobertura nacional.

Catalogo automotriz (21 de noviembre de 2026): `prisma validate`, `npm run build`, `npm run prisma:seed`, la migracion `20261122060000_vehicle_catalog` y conteos de tablas agregados en Supabase terminaron correctamente. Las pruebas unitarias focalizadas del importador aprobaron 8/8; `src/integration.supabase.test.ts` aprobo 9/9 escenarios en 141.42 s, incluyendo permiso de admin, bloqueo de importacion desde una fuente sin licencia confirmada, enlace explicito de año confirmado y aislamiento por vehiculo. No se afirma cobertura nacional: ver `docs/CATALOG_COVERAGE.md`.

Actualización RAG: compilación TypeScript aprobada; 25 pruebas unitarias en 13 archivos aprobadas; y el escenario de integración RAG en Supabase aprobó recuperación textual, citas persistidas, aislamiento del vehículo y respuesta sin evidencia. La migración `20261122010000_engrain_rag` quedó aplicada.

Actualización Decision Engine: la suite actual aprobó 34 pruebas en 16 archivos (8 escenarios Supabase permanecen excluidos por defecto). La prueba unitaria cubre la clasificación eléctrica, la inconsistencia matemática neutral y la información insuficiente; otra prueba verifica el endpoint REST y el contrato `choice` de Clef mediante `fetch` simulado. El escenario contra Supabase aprobó creación `RULE_BASED` sin credenciales Clef, aislamiento frente a un usuario ajeno, `AuditLog` de solicitud/revisión y la transición humana terminal. La migración `20261122020000_engrain_decision_engine` está aplicada. No se declara una llamada real a Clef como probada: faltan credenciales de Cloudflare.

Actualización Trust Center: compilación TypeScript y la suite actual de 34 pruebas unitarias aprobadas. El escenario Supabase `enforces Trust Center least privilege...` aprobó con un worker Vitest (para respetar el límite del Session Pooler): un `SALES_AGENT` recibe `403`, una entrada con señal de prompt injection bloquea el proveedor externo y se registra sin copiar el prompt, `SUPER_ADMIN` puede añadir `AIHumanReview`, y dicha revisión no modifica la decisión vehicular de origen. La migración `20261122030000_engrain_trust_center` quedó aplicada. No se declara evaluación de precisión, cumplimiento legal ni activación real de DeepSeek/Clef.

Actualización de datos externos: la revisión de proveedores se contrastó el 21 de noviembre de 2026 con los portales oficiales. Pasaron 11 pruebas unitarias focalizadas, incluidas carga, creación de URL firmada, fallo cerrado sin credenciales, normalización de placa, simulación y bóveda de secretos. El escenario Supabase `preserves external-data authorization, manual provenance and explicit simulation labeling` aprobó autorización, flujo manual, bloqueo de una firma de archivo inválida y estado `503 EVIDENCE_STORAGE_NOT_CONFIGURED`; `MOCK` sólo es utilizable por `SUPER_ADMIN` y devuelve `isSimulated: true`. No se probó una carga real al Storage porque este entorno no tiene `SUPABASE_URL` ni `SUPABASE_SERVICE_ROLE_KEY`.

## Alcance de la auditoría final

La ejecución final cubre autenticación y sesiones JWT, autorización y aislamiento de vehículos/talleres, Prisma/Supabase, hashes de integridad, Connect OBD2 simulado, catálogo y asistente IA, pasaporte público, QR, revocación, expiración y transferencia digital de demostración.

## Resultado

| Verificación | Resultado observado |
| --- | --- |
| Compilación TypeScript | Aprobada con `npm --prefix backend run build`. |
| Pruebas unitarias | 34 aprobadas; 16 archivos aprobados y 1 archivo de integración omitido por defecto. Incluyen Decision Engine, Storage de evidencia, extracción, citas RAG, health/CORS/errores, JWT/sesión, acceso, integridad, OBD2, IA y proveedores. |
| Integración Supabase | Escenarios seleccionados aprobados individualmente; el de datos externos validó autorización, consulta manual, firma inválida, `MOCK` y ausencia de configuración de Storage. Los escenarios existentes cubren aislamiento de taller, OBD2/IA, pasaporte, transferencia, RAG, Decision Engine y Trust Center. |
| Prisma/Supabase | 10 migraciones aplicadas y esquema actualizado, incluidas `20261122010000_engrain_rag`, `20261122020000_engrain_decision_engine`, `20261122030000_engrain_trust_center`, `20261122040000_external_document_storage` y `20261122050000_external_document_access_audit`. |
| Auditoría de producción | `npm audit --omit=dev --json`: 0 críticos, 4 altos transitivos ligados a Prisma 6; ver `KNOWN_LIMITATIONS.md`. |
| Docker | No probado: Docker Desktop no estaba activo en el equipo. El Dockerfile fue revisado y queda listo para construir en CI/hosting. |
| Frontend visual | No probado: el directorio/repositorio frontend no estaba disponible; se validaron contrato, CORS, Swagger y la URL QR configurable. |

No se declara una prueba visual del frontend ni una conexión OBD2 física como completadas.

## Comandos de cierre

```bash
npm --prefix backend run build
$env:RUN_INTEGRATION_TESTS='true'; npm --prefix backend test -- --run
npm --prefix backend exec -- prisma migrate status
```

## Controles manuales requeridos

- Abrir una URL pública de pasaporte en una sesión sin login y confirmar que no devuelve identidad de propietarios ni rutas de archivo.
- Revocar el enlace y confirmar `404`.
- Confirmar que QR apunta a `PUBLIC_PASSPORT_URL` HTTPS en el entorno desplegado.
- Revisar CORS desde el dominio real del frontend.
- Mantener la advertencia de transferencia digital visible en la interfaz.
# Actualización Scanner — 27 de noviembre de 2026

- Backend: compilación TypeScript aprobada; 190 pruebas aprobadas y 16 integraciones omitidas en la ejecución general. La prueba de permisos y observaciones se ejecutó por separado contra PostgreSQL/Supabase, con datos ficticios revertidos al finalizar, y aprobó aislamiento entre talleres, observación, revocación y pérdida de propiedad.
- Frontend: compilación de producción aprobada y 36 pruebas aprobadas. La compilación advierte que algunos paquetes JavaScript superan 500 kB.
- Chromium: recorrido de demostración aprobado para crear y guardar un escaneo simulado, compartirlo con un taller, agregar una observación y revocar el acceso.
- Las migraciones `20261127110000_diagnostic_shares` y `20261127130000_diagnostic_observations` se aplicaron a la base Supabase configurada.
- La capa OBD2 de sólo lectura y Web Bluetooth se probó con transportes y dispositivos simulados. No se ha integrado un perfil físico en la interfaz, guardado lecturas físicas ni probado hardware; no se afirma compatibilidad real.

## Preparación de producción — 30 de noviembre de 2026

- Backend: 193 pruebas aprobadas y 16 integraciones omitidas en la ejecución general; esquema Prisma validado y backend compilado. Los tests de salud cubren respuesta sin base y error sin revelar detalles.
- `npm start` se ejecutó temporalmente en modo producción con datos y conexión ficticios: `/health` devolvió 200, readiness 503 y Swagger 404; se envió SIGINT y el proceso se detuvo. No se consultó ni alteró la base real durante esa prueba.
- Frontend: compilación de release con URL HTTPS ficticia y 44 pruebas aprobadas en la suite general (con límite de 15 segundos por prueba para este equipo). Chromium verificó navegación móvil, registro, recuperación no disponible, compartición simulada y que órdenes reales no muestren datos ficticios; las respuestas de backend usadas en esas pruebas fueron simuladas.
- Se retiró una dependencia Prisma 7 no usada, se actualizó Zod y se actualizó Vitest del backend. La auditoría posterior informó cuatro alertas altas en Prisma/dependencias del backend y dos moderadas en React Router del frontend; continúan siendo bloqueos para el CI tal como está configurado. La raíz no reportó alertas en esa consulta.
- Railway rechazó el proyecto de staging por límite del plan; se comprobó que no creó recursos parciales. No se desplegaron servicios, no se ejecutaron migraciones ni hubo pruebas de HTTPS, bases, Storage o proveedores en staging.
- Capturas locales de demostración: [registro](release/registro-local.png) y [propietario](release/propietario-demo-local.png). No son capturas de un servicio público.

El intento inicial de crear un proyecto nuevo fue rechazado por Railway. Posteriormente, el usuario autorizó reutilizar `empathetic-sparkle`: se renombró `ENGRAIN`, se creó el entorno `staging` y el servicio `engrain-api`, y se configuró la referencia al repositorio sin desplegar. Railway confirma que la cuenta GitHub vinculada coincide con el propietario del repositorio. Una consulta autenticada a GitHub confirmó que ENGRAIN es privado. Las consultas de acceso de Railway devolvieron `Not Authorized` para ENGRAIN, el servicio anterior y un repositorio público de referencia; el resultado es inconcluso y no demuestra que la cuenta esté desconectada. GitHub no permitió verificar la instalación de Railway con la sesión local; el acceso efectivo de la integración permanece sin verificar.

Se generaron y sellaron dos claves JWT independientes para staging, sin imprimir sus valores. Se comprobó que `DATABASE_URL`, `CORS_ORIGIN` y `PUBLIC_PASSPORT_URL` no estaban configuradas y se desactivó el despliegue automático hasta que el código y CI estén revisados. No se inició ningún despliegue ni se accedió a datos reales durante esa configuración.
