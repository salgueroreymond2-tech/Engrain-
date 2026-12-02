# ENGRAIN — auditoría inicial para producción

Revisión del 30 de noviembre de 2026 sobre el código y el entorno disponibles. Los estados se refieren a lo comprobado; no equivalen a una aprobación de producción. No se imprimieron credenciales ni se alteraron datos de la base.

| Funcionalidad | Estado actual | Bloqueo | Acción correctiva |
| --- | --- | --- | --- |
| Frontend, landing y rutas | React/Vite y React Router existentes; compilación local | Falta URL HTTPS y prueba en Vercel | `frontend/vercel.json`, build de release y prueba de rutas en preview |
| Backend y salud | Express/TypeScript; liveness y readiness preparados | Despliegue y proxy sin verificar | Staging Railway con puerto, CORS, healthcheck y señales verificados |
| Base y migraciones | Prisma 6, 23 migraciones PostgreSQL y Supabase existente; el usuario ratificó PostgreSQL/Supabase | Staging y restauración sin verificar; 80 tablas sin RLS y con privilegios efectivos para `anon` | Priorizar [revisión de acceso](security/SUPABASE_ACCESS_REVIEW.md); probar corrección y respaldo en staging antes de publicar |
| Registro y login | Backend con bcrypt, JWT y sesiones; registro público crea propietario | Taller no se crea con registro público; falta E2E contra staging | Mantener taller deshabilitado en registro, probar alta y revocación reales en staging |
| Correo y recuperación | No se encontró flujo SMTP/recuperación | Sin implementación ni pruebas | Mantener estado no disponible; diseñar y probar flujo con tokens de un solo uso antes de habilitar |
| Garaje, historial y mantenimientos | Rutas API y UI implementadas, permisos y pruebas unitarias | Sin recorrido completo en staging | Probar con usuarios y vehículos ficticios; validar aislamiento y persistencia |
| Talleres y órdenes | API, membresías y creación/lectura básica de órdenes existentes | Configuración de taller y flujos de presupuesto/aprobación/evidencia no tienen contratos completos; no verificados en staging | Vista real informa el límite y no presenta esos pasos simulados como guardados; completar y probar los contratos pendientes |
| Facturación | Se pueden gestionar evidencias de facturas | No se encontró facturación fiscal de extremo a extremo | Considerar pendiente; no presentar adjuntos como facturación operativa |
| Documentos | Integración con bucket privado Supabase y URL firmada | Credenciales, bucket, permisos y recuperación de staging sin verificar | Configurar y probar bucket privado y acceso cruzado |
| Permisos, pasaporte y QR | Rutas y controles existentes; frontend usa `/passport/:token` | CORS, URL pública, expiración y revocación sin verificar | Configurar `PUBLIC_PASSPORT_URL` con `/passport` y probar sin sesión y tras revocación |
| Agentes y DeepSeek | Adaptador y controles de gobernanza; texto libre sujeto al guard de privacidad | Credenciales, modelo autorizado y llamadas externas no verificadas | Validar proveedores y minimización antes de activar; mantener origen local claramente marcado |
| Scanner | Simulador y compartición implementados | No hay conexión OBD2 física validada | Señalizar simulación y no prometer compatibilidad real |
| Office AI y automatizaciones | Hay catálogo/definiciones de agentes y workflows | No se verificó ejecución externa ni despliegue n8n | Mantener como pendiente; el usuario gestiona n8n |
| CI y dependencias | GitHub Actions preparado; auditorías detectaron vulnerabilidades | CI remoto, protección de rama y auditoría limpia pendientes | Ejecutar en PR aislado; resolver vulnerabilidades sin romper contratos |
| Railway y Vercel | `empathetic-sparkle` es ahora `ENGRAIN` y contiene `staging/engrain-api`; la cuenta GitHub está vinculada | La API de Railway respondió `Not Authorized` también para repositorios de referencia; acceso efectivo sin verificar. Faltan Supabase de staging, CI en GitHub y Vercel | Comprobar integración sin asumir que la cuenta esté desconectada; configurar staging aislado y aprobar CI antes de desplegar |
| Backups y observabilidad | Guías existentes | Respaldo y restauración no probados; healthcheck de Railway no es monitoreo continuo | Probar restauración aislada, alertas, rollback y permisos antes de producción |

## Notas de seguridad y compatibilidad

- La base seguirá en PostgreSQL/Supabase según la decisión del usuario. Hay migraciones y consultas con sintaxis PostgreSQL (`ON CONFLICT`, JSONB, búsquedas de texto y bloqueos).
- `TRUST_PROXY_HOPS` viene desactivado por defecto. Habilitar solo tras verificar la cadena de proxy y el acceso directo; los limitadores actuales están en memoria y no se comparten entre réplicas.
- `GET /health` y `/api/v1/health` indican que el proceso responde; `/api/v1/health/ready` comprueba la base. No publican detalles de configuración.
- Las imágenes, capturas y pruebas locales no demuestran HTTPS, copias, CORS, permisos ni integraciones de un entorno público.
