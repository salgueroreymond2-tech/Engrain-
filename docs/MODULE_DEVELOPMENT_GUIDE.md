# Guía breve para crear módulos ENGRAIN

## Ubicación y límites

- Frontend: crea un módulo bajo `frontend/src/modules/<dominio>/` sólo cuando exista una funcionalidad real que necesite componentes, estado o transformaciones propios.
- Backend: usa `backend/src/modules/<dominio>/` y conserva el flujo `router → controller → service` que ya aparece en la mayoría de dominios.
- Mantén los componentes visuales generales en `frontend/src/components/ui/`; evita que los módulos importen detalles internos de otro dominio.
- Expón las entradas públicas desde `index.ts` sólo cuando otra parte necesite importarlas. Mantén rutas, controladores y contratos API estables.

## Separación práctica

- La página compone la experiencia y conecta el dominio con la ruta.
- Los componentes de módulo presentan datos y reciben acciones por props.
- Los hooks contienen estado/orquestación de UI cuando simplifican la página y pueden probarse por separado.
- Los servicios de frontend llaman a `api-client`; no duplican reglas del servidor.
- El backend valida las solicitudes en schemas, autoriza en servidor y conserva reglas de negocio en servicios. Extrae consultas Prisma a un repositorio sólo cuando la reutilización o la claridad lo justifiquen.
- Las transformaciones puras del dominio van en `utils/` y deben tener pruebas unitarias.

## Antes de refactorizar

1. Registra rama y estado Git; trabaja desde la base de PR acordada.
2. Ejecuta los comandos disponibles en el paquete afectado y anota fallos previos.
3. Busca imports, rutas, pruebas y contratos que usen la pieza.
4. Define el comportamiento que debe permanecer igual antes de moverlo.
5. Refactoriza una responsabilidad por cambio y compara pruebas/build.

## En este repositorio

- Backend: `npm test`, `npm run build`; Prisma se genera con `npm run prisma:generate` desde `backend/`.
- Frontend: `npm test`, `npm run lint` (TypeScript `--noEmit`) y `npm run build` desde `frontend/`.
- El esquema PostgreSQL de Supabase es compartido por los dominios. Un refactor de módulos no requiere editar ni migrar Prisma.
- Conserva `AuthContext`, JWT, `api-client`, `ProtectedRoute` y las autorizaciones backend como fuentes existentes de identidad y acceso.
- Agentes, IA, OBD2, storage y n8n son integraciones con políticas propias; no copies reglas o credenciales dentro de cada módulo.

## Revisión y rollback

Cada PR debe enumerar contratos mantenidos, archivos movidos/creados, pruebas ejecutadas y límites conocidos. Mantén un punto de entrada compatible si las rutas todavía importan una página antigua. Para una refactorización sin migración, revertir el commit/PR restaura el código anterior sin cambios de datos.
