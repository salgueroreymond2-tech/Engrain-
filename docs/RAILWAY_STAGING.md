# Estado de Railway para ENGRAIN

El proyecto Railway `ENGRAIN` contiene el entorno `staging` y el servicio `engrain-api`. La configuración apunta a la rama `ray` del repositorio y a `/backend`. No hay un despliegue activo y el despliegue automático está deshabilitado mientras se revisan y suben el código y el workflow de CI.

Ya están configuradas `NODE_ENV`, `ENABLE_SWAGGER` y dos claves JWT independientes, guardadas como secretos sellados. Sus valores no figuran en este documento ni deben compartirse en el chat.

## Lo que falta

1. Identificar una base de pruebas **separada de las que contienen aplicaciones existentes**. El usuario mostró dos proyectos de Supabase: `Engrain`, que coincide con la base local, y otro proyecto con tablas de gastos. La presencia de tablas no confirma si contienen filas, pero tampoco permite tratarlo como base vacía; no modificarlo. Supabase indica que el plan gratuito permite dos proyectos activos por usuario propietario o administrador, por lo que crear un tercero podría estar limitado si ambos cuentan para la cuota. No se ha detectado una sesión administrativa de Supabase en este entorno. Si se decide usar PostgreSQL aislado en Railway para staging, conservar Supabase como base principal y no inferir que sus servicios de Storage estén disponibles en la base de pruebas. Fuentes: [límites de Supabase](https://supabase.com/docs/guides/platform/billing-on-supabase), [plan gratuito de Railway](https://docs.railway.com/pricing/free-plan).
2. Cuando exista una base de pruebas confirmada, configurar `DATABASE_URL` directamente en Railway → `ENGRAIN` → `staging` → `engrain-api` → **Variables**, utilizando la conexión PostgreSQL de ese proyecto. Nunca colocar la contraseña o la URL de conexión en el chat, repositorio o variables `VITE_`.
3. Cuando se conozca la URL HTTPS real del frontend de pruebas, configurar `CORS_ORIGIN` con su origen exacto y `PUBLIC_PASSPORT_URL` con la ruta HTTPS terminada en `/passport`. No inventar dominios ni usar comodines.
4. Revisar y subir la versión del código que se quiera desplegar y el workflow de CI, confirmar el acceso de Railway al repositorio y resolver las alertas de seguridad. Probar migraciones y autorización únicamente en staging antes de contemplar producción.
5. Revisar el primer build controlado y que Railway detecte `backend/Dockerfile`; comprobar readiness, errores, aislamiento, restauración y rollback. Habilitar el despliegue automático solo cuando CI esté publicado y verificado.

Para requisitos completos y recuperación, consultar [DEPLOYMENT.md](DEPLOYMENT.md), [PRODUCTION_CHECKLIST.md](PRODUCTION_CHECKLIST.md) y [ROLLBACK.md](ROLLBACK.md).
