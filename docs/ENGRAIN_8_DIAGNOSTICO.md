# ENGRAIN 8.0: diagnóstico inicial

Revisión del 27 de noviembre de 2026 sobre el repositorio local. El laboratorio original de SecureVault no fue localizado; se utilizan los requisitos incluidos en el encargo. La base existente es PostgreSQL/Supabase, por decisión previa del usuario y `AGENTS.md`.

Este documento conserva el diagnóstico inicial. La implementación y las comprobaciones posteriores de permisos selectivos, observaciones y transporte experimental están descritas en [SCANNER.md](SCANNER.md).

## Implementado y comprobado en código

- JWT HS256, bcrypt, sesiones revocables, roles obtenidos del servidor, autorización de vehículos y validación Zod. Existen pruebas unitarias; la comprobación integral contra Supabase requiere un entorno de prueba.
- Diagnósticos con lecturas y DTC, historial y proveedor OBD2 simulado claramente identificado. No existe un conector físico validado.
- Bóveda AES-256-GCM para credenciales externas recuperables, con clave de servidor y nonce aleatorio.
- Interfaz existente de diagnósticos de propietario y taller, y AG-03 que consulta registros autorizados.

## Parcial y pendiente

- El acceso a diagnósticos se basa en permisos generales del vehículo; falta compartir y revocar un reporte específico y definir su retención.
- La recuperación de contraseña, MFA, aislamiento multiempresa integral, rate limiting distribuido, copias y restauración verificadas, monitorización y despliegue real requieren trabajo o validación adicional.
- DeepSeek de texto libre y Jev real tienen restricciones de privacidad; no se debe suponer que hayan realizado una llamada real.
- No se verificó hardware BLE/OBD2, conectividad real con proveedores, configuración de Supabase, hosting ni flujos n8n. El usuario se encarga de n8n.
- El árbol de trabajo contiene numerosos cambios anteriores sin confirmar. No se deben descartar ni mezclar automáticamente en commits o PR nuevos.

## Riesgos y conservación

Una lectura simulada podía generar un evento de kilometraje y actualizar el kilometraje del vehículo: se bloquea esa propagación en esta iteración. Los datos históricos existentes no se modifican; requieren revisión manual. Los permisos de vehículo no equivalen a una compartición selectiva de reportes. Deben conservarse PostgreSQL/Supabase, el historial, las rutas existentes, el dashboard de taller, la identidad visual vigente y los límites de seguridad de IA.
