# Preparar ENGRAIN para staging de producción

El frontend y backend carecían de configuración completa para desplegarse juntos: React Router necesitaba rewrites, el build podía usar una API local y la pantalla de registro ofrecía un rol que el backend no crea. Además, algunas acciones de taller presentaban datos de demostración o modificaciones no persistidas como si fueran reales.

Este cambio prepara Vercel con rewrite SPA y comprobación de API HTTPS, agrega liveness/readiness y cierre controlado al backend, configura un límite explícito de proxies confiables y documenta el despliegue. El registro identifica que el alta de talleres y la recuperación de contraseña están pendientes; las acciones de órdenes y evidencia que no tienen contrato real dejan de informar éxito simulado. PostgreSQL/Supabase se mantienen por decisión del usuario y no se ejecutan migraciones automáticamente.

La actualización de Zod y Vitest del backend elimina las alertas críticas detectadas en herramientas de prueba y la alerta alta de Zod. Persisten cuatro alertas altas relacionadas con Prisma y dos moderadas de React Router, por lo que CI debe seguir bloqueando la promoción hasta resolverlas o contar con una revisión formal. Ver [auditoría](PRODUCTION_AUDIT.md), [pruebas](TEST_REPORT.md), [despliegue](DEPLOYMENT.md) y [rollback](ROLLBACK.md).

No se ha desplegado staging ni producción. El proyecto Railway elegido fue renombrado `ENGRAIN` y tiene el servicio `engrain-api` configurado en staging. Railway confirma que hay una cuenta GitHub vinculada, pero su API responde `Not Authorized` al consultar tanto ENGRAIN como repositorios de referencia; no se ha determinado la causa. Faltan verificar acceso efectivo, publicar el código y CI revisados, configurar Supabase de staging y Vercel, verificar respaldos y restauración, probar permisos reales y certificados HTTPS. Las capturas son locales y las pruebas E2E usan respuestas simuladas cuando se indica.

Este archivo es un borrador; no existe un PR creado. El checkout contiene cambios previos sin confirmar y debe revisarse antes de preparar una rama limpia, sin incluir secretos ni evidencias reales.
