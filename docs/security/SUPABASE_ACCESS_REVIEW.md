# Revisión de acceso a Supabase — ENGRAIN

Estado: **riesgo por corregir; no ejecutar cambios en producción hasta probar una solución y disponer de respaldo**. Revisión basada en la captura compartida y consultas de solo lectura a los catálogos de PostgreSQL; no se consultaron filas de las aplicaciones ni se imprimieron credenciales.

## Evidencia

- En el esquema `public` se contaron 80 tablas, las 80 con RLS desactivado.
- Las 80 tienen privilegios efectivos de `SELECT` para `anon` y también al menos uno de `INSERT`, `UPDATE` o `DELETE` para `anon`; el rol `anon` tiene uso del esquema. El rol `authenticated` tiene `SELECT` en las 80 tablas.
- Se contaron cero políticas RLS en `public`, cero vistas, cero vistas materializadas y cero funciones `SECURITY DEFINER` ejecutables por `anon` en ese esquema.
- Existen 32 entradas de privilegios predeterminados para `anon`/`authenticated` en tablas de `public`, distribuidas entre dos propietarios. Deben revisarse ambas identidades administrativas y los efectos de cambiar sus privilegios; no basta con proteger las tablas actuales.
- El usuario de base que utiliza el backend actualmente posee las 80 tablas y puede omitir RLS. El rol `service_role` también tiene capacidad de omitir RLS.
- El endpoint `/rest/v1/` respondió HTTP 401 cuando se consultó sin clave ni datos. Esto no demuestra que las tablas estén protegidas para un cliente con clave pública; tampoco demuestra que haya ocurrido un acceso no autorizado.
- No hay una prueba de acceso con la clave pública ni una verificación administrativa de qué esquemas expone Data API. El proyecto mostrado en Supabase indica `No backups`; esto no confirma ni descarta copias manuales fuera de la plataforma.

Sin RLS, una tabla de un esquema expuesto puede ser accesible mediante Data API por roles que tengan privilegios; la URL y clave pública por sí solas no sustituyen políticas. El backend Express y sus permisos no controlan una consulta que llegue directamente a Data API. Referencia: [Supabase: Row Level Security](https://supabase.com/docs/guides/database/postgres/row-level-security).

## Prueba local aislada

Se ejecutó una prueba en memoria con PGlite y una tabla de datos ficticios. Con permisos amplios, `anon` y `authenticated` podían leerla; tras habilitar RLS sin políticas, sus lecturas y escrituras quedaron bloqueadas y el propietario conservó acceso. Al revocar los privilegios, las lecturas directas también quedaron denegadas. No se usaron credenciales ni datos de producción.

Esta prueba muestra el comportamiento básico de PostgreSQL, pero no verifica el esquema completo, los privilegios predeterminados, Data API, Storage ni otras integraciones de Supabase. No sustituye las pruebas en staging ni la restauración del respaldo.

## Propuesta para revisión, todavía no aplicada

1. Identificar todos los consumidores de tablas mediante Data API, RPC, paneles o integraciones externas; buscar cualquier cliente que use roles `anon` o `authenticated`. No asumir que el repositorio muestra todos los consumidores existentes.
2. Preparar una base de pruebas aislada, proteger cualquier copia que pueda contener datos personales y comprobar la restauración de un respaldo reciente. Guardar por separado el inventario de tablas, políticas, roles y ACL necesarias para un rollback exacto.
3. Revisar en staging una migración que habilite RLS en cada tabla de `public` y quite los privilegios de acceso directo que no sean necesarios a `anon` y `authenticated`. Definir explícitamente cualquier política que sí se necesite. Revisar los privilegios predeterminados para **ambos propietarios** y otros esquemas relevantes; no conceder permisos genéricos durante el rollback.
4. En staging probar las cuatro operaciones de Data API para `anon` y `authenticated`, incluido aislamiento entre usuarios; confirmar que la API Express sigue funcionando con su rol autorizado, que Storage privado y sus URLs firmadas siguen funcionando y que otras integraciones documentadas no se rompen.
5. Revisar el SQL, respaldo, restauración y pruebas; preparar rollback a partir de las ACL originales. Aplicar en producción solo después de completar esas condiciones y coordinar una ventana de cambio. No ejecutar `migrate reset`, no copiar datos reales a entornos no protegidos y no asumir que `REVOKE` o cambiar RLS son inocuos para clientes existentes.

El riesgo sigue abierto. Ninguna instrucción de este documento se ejecutó contra producción.
