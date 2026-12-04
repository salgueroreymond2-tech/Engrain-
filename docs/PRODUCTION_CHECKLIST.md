# Lista de verificación de producción

Estado: **desplegado con verificaciones parciales y riesgos abiertos**. Ningún elemento se considera aprobado por existir este archivo. Ver el estado real en [DEPLOYMENT.md](DEPLOYMENT.md).

- [ ] **Prioridad alta:** corregir y comprobar RLS/permisos de las tablas Supabase, incluidos privilegios predeterminados de ambos propietarios. Ver [revisión de acceso](security/SUPABASE_ACCESS_REVIEW.md). El servicio ya está publicado por solicitud del usuario; preparar staging, respaldo y pruebas antes de aplicar cambios a la base.

- [ ] Inventariar hosting, dominios, acceso al repositorio, regiones y entornos existentes sin duplicarlos.
- [x] Confirmar que se mantienen PostgreSQL y Supabase; no cambiar la base existente.
- [x] Reutilizar el proyecto Railway elegido, renombrarlo `ENGRAIN` y preparar `staging/engrain-api` sin desplegar.
- [x] Verificar con la sesión local de GitHub que el repositorio ENGRAIN es privado.
- [x] Publicar una versión combinada en Railway y comprobar portada, `/login`, salud, conexión con PostgreSQL y autorización sin sesión.
- [ ] Probar login real, flujos autenticados y aislamiento entre roles; el despliegue se realizó desde una copia local, no desde GitHub ni mediante CI.
- [x] Generar claves JWT separadas para el servicio de staging y guardarlas selladas en Railway.
- [x] Desactivar el despliegue automático de staging hasta que la rama incluya código y CI revisados.
- [ ] Configurar `DATABASE_URL` de un Supabase de pruebas separado y los orígenes HTTPS reales en `CORS_ORIGIN` y `PUBLIC_PASSPORT_URL`.
- [ ] Verificar el acceso efectivo de la integración Railway/GitHub. Railway reconoce la cuenta vinculada, pero su API devuelve `Not Authorized` también para repositorios de referencia; la sesión local no pudo consultar la instalación Railway.
- [ ] Confirmar `Wait for CI` con un workflow realmente publicado y aprobado en la rama `ray`; validar Docker en el primer build controlado y volver a habilitar el despliegue automático solo cuando proceda.
- [ ] Ejecutar `npm run build:release` con una URL real HTTPS de API; verificar renovación y rutas directas en Vercel preview.
- [ ] Verificar `/health`, `/api/v1/health/ready`, cierre controlado y valor de `TRUST_PROXY_HOPS` según la red real, además de monitoreo externo continuo.
- [ ] Corregir o aceptar con evaluación documentada las vulnerabilidades de `npm audit` y comprobar Dependabot.
- [ ] Ejecutar CI y secret scanning en GitHub; exigir sus resultados en la protección de rama.
- [ ] Separar staging y producción, permisos, base de datos, buckets y credenciales.
- [ ] Confirmar HTTPS, dominios, CORS exacto, configuración de proxy confiable y cabeceras en URLs propias.
- [ ] Verificar Supabase: conexiones TLS, mínimo privilegio, red, bucket privado, copias y restauración en entorno aislado.
- [ ] Revisar migraciones; probar `prisma migrate deploy` una vez en staging antes de producción.
- [ ] Probar login, expiración, revocación, rate limiting, aislamiento entre propietarios y talleres y errores sin secretos.
- [ ] Resolver recuperación segura de contraseña, MFA, revocación de sockets y límites distribuidos antes del uso sensible.
- [ ] Verificar en staging y producción la compartición y revocación por reporte; definir plazos de retención y completar pruebas de permisos cruzados para Scanner.
- [ ] Ejecutar análisis de seguridad sólo sobre entornos propios autorizados y registrar resultados sin datos sensibles.
- [ ] Validar en hardware autorizado cualquier integración OBD2 futura; no publicar afirmaciones de compatibilidad sin pruebas.
- [ ] Verificar proveedores de IA y sus controles de privacidad; no habilitar Jev/DeepSeek de texto libre sin una minimización revisada.
- [ ] Probar rollback del frontend, backend y restauración de datos. Coordinar n8n con su responsable; no hay flujos verificados aquí.
