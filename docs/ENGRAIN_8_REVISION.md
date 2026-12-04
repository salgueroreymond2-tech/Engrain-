# ENGRAIN 8.0: entregas para revisión

Las siguientes son propuestas de PR, **no PR creados**. El checkout contiene cambios anteriores sin confirmar en muchos de los mismos archivos, y el entorno no dispone de `gh` ni permite escribir en el `.git` original. Antes de publicar, preservar y clasificar esos cambios en un checkout limpio; no usar `git add .` ni confirmar datos de prueba o secretos indiscriminadamente. Los tres conjuntos necesitan una base que ya contenga las dependencias y cambios anteriores de ENGRAIN.

## PR-01 — Aislar simulaciones y reforzar criptografía

**Objetivo:** evitar que datos simulados alteren el historial de kilometraje y comprobar autenticación de la bóveda AES-GCM. **Archivos principales:** `backend/src/modules/diagnostics/diagnostic.service.ts`, `backend/src/modules/trust/trust.service.ts`, `backend/src/modules/external-data/credential-vault.ts`, pruebas correspondientes, `docs/ENGRAIN_8_DIAGNOSTICO.md`, `docs/OWASP_2025.md`. No hay migración de esquema. Riesgos: los registros simulados históricos no se corrigieron; pruebas de aislamiento integral y entorno real pendientes. Ejecutar pruebas de seguridad focalizadas y la suite del backend.

## PR-02 — Simulador ENGRAIN Scanner

**Objetivo:** ofrecer un simulador identificado, compartir un informe concreto con un taller y conservar observaciones con revocación de acceso. **Archivos principales:** `frontend/src/components/scanner/`, `frontend/src/services/obd/`, vistas de propietario y taller, `backend/src/modules/diagnostics/`, contrato/OpenAPI y `docs/SCANNER.md`. Las dos migraciones aditivas de permisos y observaciones fueron aplicadas a la base configurada; la prueba contra Supabase usó datos ficticios y revirtió sus cambios. La [captura de demostración](engrain8-scanner-demo.png) usa datos ficticios. Pendientes: integración de un perfil de adaptador real, guardado de lecturas físicas, aplicación móvil y validación con hardware. El transporte BLE preparado no está conectado a la interfaz.

## PR-03 — Preparación de despliegue y CI

**Objetivo:** preparar comprobaciones reproducibles y despliegue controlado. **Archivos principales:** `.github/workflows/ci.yml`, `.github/dependabot.yml`, `backend/package-lock.json`, `backend/Dockerfile`, `backend/.dockerignore`, `docs/DEPLOYMENT.md`, `docs/DEPLOY_RESEARCH.md`, `docs/PRODUCTION_CHECKLIST.md`, `docs/ROLLBACK.md`, `docs/TEST_REPORT.md`. No se ejecutan migraciones al arrancar la imagen; deben gestionarse por separado. El CI y Docker aún no se han ejecutado en GitHub/daemon real; `npm audit` detecta vulnerabilidades altas y debe impedir una promoción hasta resolverlas o documentar una excepción revisada. Gitleaks puede requerir licencia cuando el repositorio pertenece a una organización.

## Orden para preparar los PR

1. Revisar el estado del árbol, guardar el trabajo previo y verificar las dependencias entre cambios.
2. Crear un checkout limpio y ramas separadas desde una base que incluya los cambios previos necesarios; trasladar únicamente los archivos o fragmentos revisados de cada grupo.
3. Ejecutar compilación, pruebas y auditoría en cada rama, revisar las diferencias y crear los PR con los riesgos y capturas correspondientes.
4. Verificar staging, credenciales y migraciones del entorno de destino antes de desplegar. Las dos migraciones de Scanner ya fueron aplicadas únicamente a la base configurada en este entorno. La autorización previa del usuario no convierte pruebas pendientes en aprobadas.
