# Recuperación y rollback

1. Detener promoción y, si es necesario, el tráfico al servicio afectado. Conservar logs minimizados, identificadores de versión y hora del incidente.
2. En el hosting del frontend, promover el último artefacto conocido compatible. En el backend, volver a la imagen anterior comprobando antes que soporte el esquema vigente y sus variables.
3. No asumir que revertir código revierte migraciones. No ejecutar `prisma migrate reset` en producción ni alterar manualmente tablas sin plan revisado.
4. Si falla una migración, detener despliegues, inspeccionar `prisma migrate status` con credenciales apropiadas, registrar el estado y preparar una migración correctiva conforme a la documentación de Prisma. No repetir ciegamente.
5. Si se necesita restaurar datos, elegir un respaldo conocido y restaurarlo primero en un entorno aislado; verificar integridad, acceso y pérdida temporal aceptable. Acordar el corte y la restauración de producción con el responsable.
6. Deshabilitar credenciales o funciones afectadas mediante configuración o despliegue controlado. No caer a demo como si fuera un servicio real. Para n8n, coordinar el apagado con su responsable.

Estos pasos son una guía; no se ha ejecutado una restauración ni medido RTO/RPO en el entorno del usuario.
