# ENGRAIN — coherencia del historial de migraciones

> Reporte generado desde Prisma y `backend/prisma/migrations`. La comprobación no conecta a Supabase.

- Provider lock: PostgreSQL.
- Migraciones: 31; directorios sin SQL vacío o faltante: 0.
- Tablas Prisma: 87; ausentes en CREATE TABLE del historial: 0.
- Enums Prisma: 97; ausentes en CREATE TYPE del historial: 0.

## Limitación de verificación

No se encontró un servicio PostgreSQL local activo para replay de la cadena. No se conectó, modificó ni restauró la base de Supabase. Antes de dar por reproducible el bootstrap debe levantarse una base aislada vacía, ejecutar `prisma migrate deploy`, `prisma generate`, ejecutar el seed bajo su guard local y correr pruebas relacionales. La ejecución de `migrate reset` en Supabase está prohibida.

El seed existente se limita ahora a `localhost` y bases `engrain_dev`, `engrain_test` o `engrain_demo`; requiere `ENGRAIN_ALLOW_DEMO_SEED=true` y `ENGRAIN_DEMO_SEED_PASSWORD` sintética. El cliente se importa desde el output Prisma del proyecto y usa `PrismaPg`.
