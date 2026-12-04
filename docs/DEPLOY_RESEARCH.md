# Investigación de despliegue — 27 de noviembre de 2026

Consulta documental; precios y condiciones pueden cambiar, no son una cotización ni prueban que existan cuentas o recursos. La base acordada sigue siendo Supabase/PostgreSQL. Antes de elegir un proveedor hay que revisar disponibilidad, condiciones de la cuenta y costos reales; no se creó ni publicó ningún servicio.

| Plataforma | Costo y disponibilidad según documentación | Operación y ajuste al proyecto |
| --- | --- | --- |
| [Railway](https://railway.com/pricing) | Prueba con crédito único de USD 5 durante 30 días; Hobby incluye USD 5 mensuales de uso. Consumo adicional puede generar cargos. | Adecuado para Express y contenedores; revisar [regiones](https://docs.railway.com/deployments/regions), límites, suspensión y conexión TLS hacia Supabase. Mantener backups de base separados del ciclo del contenedor. |
| [Render](https://render.com/docs/free) | Un servicio web gratuito puede dormir tras 15 minutos sin tráfico; la documentación indica que la capa gratuita no debe usarse para producción. | Integra Git y despliegues; su [documentación de despliegues](https://render.com/docs/deploys) explica promoción y auto-deploy. La instancia gratuita tiene almacenamiento efímero; no usarlo para evidencias. |
| [Fly.io](https://fly.io/pricing/) | La página consultada describe Free con USD 5 de uso mensual y hasta tres máquinas; exige tarjeta y puede pasar a pago por uso al alcanzar el límite. | La [facturación de recursos](https://fly.io/docs/about/pricing/) depende de región, tamaño, almacenamiento y red. [Autostop/autostart](https://fly.io/docs/launch/autostop-autostart/) es configurable; requiere más administración de máquinas, secretos y despliegues. |
| [Vercel](https://vercel.com/docs/frameworks/frontend/vite) | Hobby tiene límites y está destinado a uso personal/no comercial según sus [términos](https://vercel.com/legal/terms). | Alternativa para el frontend estático Vite con Git y HTTPS. Configurar fallback de rutas SPA y sólo la URL pública de API en `VITE_API_BASE_URL`; revisar tráfico, cuotas y términos. |

## Comparación y propuesta

Railway simplifica la publicación de un backend Node desde Git y resulta una opción inicial para staging, sujeto a confirmar presupuesto, región y servicios ya existentes. Render facilita una demostración de bajo uso pero sus límites gratuitos y suspensión no sirven como evidencia de disponibilidad de producción. Fly permite control de máquinas y suspensión, con mayor responsabilidad operativa. Vercel es una opción separada para los archivos estáticos; no reemplaza el servidor Express ni hace que Socket.IO esté operativo automáticamente.

La propuesta para revisar es frontend Vite en Vercel, API Node 22 en Railway y Supabase PostgreSQL/Storage existentes. No sustituir una instalación real que ya funcione sin antes comprobarla. Staging y producción deben tener proyectos, secretos, CORS y dominios separados. La conectividad del backend con Supabase debe cifrarse y limitarse según las opciones verificadas de ambos proveedores; no se promete red privada entre proveedores ni residencia geográfica.

El cálculo final debe incluir CPU/RAM, horas activas, construcción, tráfico, logs, almacenamiento, retención de respaldos, base de datos, posibles cobros por salida de datos y recursos de n8n bajo responsabilidad del usuario. Antes de contratar se deben confirmar precios actuales y límites de gasto. Los [respaldos de Supabase](https://supabase.com/docs/guides/platform/backups) dependen del plan y deben restaurarse en una prueba aislada; no se ha comprobado que el proyecto tenga un respaldo recuperable. No se identificaron ofertas educativas verificadas para esta cuenta.

## Procedimiento recomendado

Inventariar primero el hosting y dominio existentes; configurar staging sin datos reales; comprobar build, `health`, logs, autenticación y aislamiento; revisar migraciones y restauración; medir costo y límite de gasto; sólo entonces preparar promoción a producción. Aplicar `prisma migrate deploy` mediante un paso único controlado, no desde cada réplica. Desactivar auto-deploy o exigir CI y revisión hasta comprobar políticas de GitHub. Ver `DEPLOYMENT.md`, `PRODUCTION_CHECKLIST.md` y `ROLLBACK.md`.
