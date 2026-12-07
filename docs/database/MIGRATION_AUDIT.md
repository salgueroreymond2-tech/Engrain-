# ENGRAIN — coherencia del historial de migraciones

> Reporte generado desde Prisma y `backend/prisma/migrations`. La comprobación no conecta a Supabase.

- Provider lock: PostgreSQL.
- Migraciones: 31; directorios sin SQL vacío o faltante: 0.
- Tablas Prisma: 87; ausentes en CREATE TABLE del historial: 0.
- Enums Prisma: 97; ausentes en CREATE TYPE del historial: 0.

## Limitación de verificación

El entorno local no tenía PostgreSQL activo y no se conectó, modificó ni restauró Supabase. La CI del repositorio valida actualmente la cadena en PostgreSQL efímero con `prisma migrate deploy`; esta verificación de migraciones no ejecuta seeds ni sustituye las pruebas relacionales opt-in. La ejecución de `migrate reset` en Supabase está prohibida.

El seed existente se limita ahora a `localhost` y bases `engrain_dev`, `engrain_test` o `engrain_demo`; requiere `ENGRAIN_ALLOW_DEMO_SEED=true` y `ENGRAIN_DEMO_SEED_PASSWORD` sintética. El cliente se importa desde el output Prisma del proyecto y usa `PrismaPg`.
