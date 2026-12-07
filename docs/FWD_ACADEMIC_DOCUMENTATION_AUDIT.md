# ENGRAIN — auditoría documental académica FWD, Paso 5

Fecha de revisión: 7 de diciembre de 2026. Rama revisada: `ray`.

## Alcance y criterio

Esta matriz contrasta los entregables descritos para el Paso 5 de FWD con los archivos encontrados en el repositorio. Distingue entre material localizado, evidencia técnica y material externo no verificado. La existencia de una pantalla, endpoint o nota técnica no demuestra por sí sola que el anteproyecto académico contenga el requisito correspondiente.

El usuario confirmó que el **anteproyecto oficial ya fue entregado**. Se reconoce como entregable externo completado; su contenido no se encuentra en esta copia del repositorio y por ello no se valida ni se modifica. No se rehace ni se sustituye por este informe.

## Matriz de entregables

| Entregable | Evidencia localizada | Estado verificable | Observación / pendiente |
| --- | --- | --- | --- |
| Anteproyecto oficial | Confirmación expresa del usuario en la conversación; archivo no localizado en el repositorio | Entregado externamente; contenido no verificado | Portada, índice, introducción, desarrollo, objetivos, RF/RNF, HU, mockups, marca y cronograma no pueden comprobarse sin una copia de consulta. No se solicita volver a entregarlo al profesor. |
| Libro de marca | `docs/BRAND_GUIDELINES.md`, `frontend/DESIGN_SYSTEM.md`, logos en `frontend/public/` | Parcial | El libro oficial completo no está localizado. Se actualizó el resumen documental con la paleta aprobada y se registró la discrepancia con el tema del frontend. Misión, valores, retícula, espacio de protección, tamaños mínimos, CMYK oficial y usos incorrectos siguen sin verificar. |
| Mockups / capturas | `docs/mobile/{propietario-web,taller-web,scanner-web}.png`, `docs/scanner-mobile-preview.png`, `docs/engrain8-scanner-demo.png`, `docs/release/{registro-local,propietario-demo-local}.png` y las imágenes de `frontend/public/images/hero/` | Parcial | Las imágenes de `docs/release/` se identifican como locales/demo. Las capturas web y de scanner muestran algunas vistas; las imágenes hero son material visual, no capturas funcionales. No se certifica cobertura de todos los roles, recuperación, perfil, privacidad, términos, eliminación o integraciones. |
| Diagrama ER | `docs/DATABASE.md` y `docs/database/ER_PRISMA.md` | Presente con salvedad | `DATABASE.md` conserva el diagrama conceptual previo; `ER_PRISMA.md` representa el esquema físico generado desde Prisma. No se pudo comparar contra una copia externa aprobada del diagrama académico. |
| Diccionario de datos | `docs/database/DATA_DICTIONARY.md` | Presente | Generado desde Prisma, incluye tablas, columnas, tipos, obligatoriedad, defaults, claves y relaciones. Para mantenerlo vigente se regenera con `npm run db:docs`. |
| Requerimientos RF/RNF | No se encontró catálogo académico RF/RNF independiente | No verificado / pendiente de archivo fuente | `docs/API_CONTRACT.md` especifica contratos, permisos y rutas, pero no reemplaza una lista aprobada de requisitos con código, prioridad, rol y módulo. No se inventan ni renumeran identificadores. |
| Historias HU | No se encontró catálogo académico HU independiente | No verificado / pendiente de archivo fuente | La lógica de producto y las pruebas ofrecen evidencia técnica, no criterios de aceptación aprobados enlazados con códigos HU/RF. No se reconstruyen historias como si fueran las entregadas. |
| Cronograma | No se encontró cronograma académico versionado | No verificado / pendiente de archivo fuente | Se solicitaron estados del 3 y 9 de diciembre de 2026. La revisión tiene fecha 7 de diciembre; el día 9 aún es futuro y no se le atribuyen estados históricos. No se fabrica un cronograma. |
| Documentación de agentes IA | `docs/AI_AGENTS.md`, `docs/FWD_3_4_AI_AGENTS_AUDIT.md`, `docs/AI_HUB.md`, `docs/RAG.md` | Presente, con límites | `FWD_3_4_AI_AGENTS_AUDIT.md` es la referencia de estado más reciente. Distingue perfiles LLM condicionales de rutas deterministas y deja pendiente evidencia de llamadas reales aprobadas en staging para certificar agentes generativos. |
| Integraciones externas | `docs/integrations/`, `docs/VPIC_NHTSA_INTEGRATION.md`, `docs/EGOBYTES_SANDBOX.md`, `docs/INS_MARCHAMO_API_REVIEW.md` | Presente, estados mixtos | vPIC está documentada como decodificación técnica parcial y las fuentes institucionales como manuales, condicionadas o sin autorización automática. `INTEGRATION_STATUS.md` fue verificada el 21 de noviembre; confirmar su vigencia antes de usarla como estado de producción actual. |

## Comprobación de la lista del anteproyecto

Los puntos de esta tabla se refieren al anteproyecto externo confirmado. Como el archivo no se encontró, ninguno de sus contenidos se marca como revisado.

| Sección pedida | Contenido del anteproyecto | Evidencia actual en repositorio |
| --- | --- | --- |
| Portada e índice | No verificado | No hay copia del anteproyecto. |
| Introducción y desarrollo | No verificado | La descripción de producto en `README.md` no acredita el texto académico. |
| Objetivo general y 3–6 objetivos específicos | No verificado | No hay objetivos académicos codificados/localizados. |
| RF/RNF con códigos únicos, prioridad y rol/módulo | No verificado | Hay contratos técnicos, sin catálogo aprobado verificable. |
| HU con criterios, prioridad y relación con requisitos | No verificado | No hay matriz HU↔RF/RNF aprobada en los archivos hallados. |
| Mockups | No verificado para el anteproyecto | Hay capturas locales y material de producto parcial; no se conoce qué imágenes se entregaron. |
| Libro de marca | No verificado para el anteproyecto | El resumen local es parcial y no sustituye el libro completo. |
| Cronograma | No verificado | No existe el archivo fuente; el estado del 9 de diciembre aún no puede ser histórico a esta fecha. |

## Mapa entre documentación FWD y evidencia técnica

| Área FWD | Referencia técnica localizada | Qué acredita y qué no acredita |
| --- | --- | --- |
| Arquitectura y contrato | `docs/ARCHITECTURE.md`, `docs/API_CONTRACT.md` | Describe la arquitectura modular y las rutas versionadas; no prueba disponibilidad de proveedores externos. |
| Modelo de datos | `backend/prisma/schema.prisma`, `docs/database/ER_PRISMA.md`, `docs/database/DATA_DICTIONARY.md`, `docs/database/MIGRATION_AUDIT.md` | Documenta el modelo de Prisma y el replay de migraciones en PostgreSQL efímero de CI; no es certificación de producción Supabase. |
| Agentes | `docs/FWD_3_4_AI_AGENTS_AUDIT.md` | Declara estados y limitaciones verificables en código; no certifica llamadas reales a LLM ni persistencia en staging. |
| API externa | `docs/VPIC_NHTSA_INTEGRATION.md`, `docs/integrations/INTEGRATION_STATUS.md` | Distingue decodificación vPIC de datos legales/históricos y detalla dependencias de autorización de terceros. |
| Pruebas | `docs/FWD_TEST_REPORT.md` | Reporta 348 backend aprobadas, 78 frontend aprobadas y 17 integraciones DB omitidas en el registro existente; no equivale a E2E completo contra producción. |
| Interfaz/capturas | `docs/mobile/`, `docs/release/`, `docs/scanner-mobile-preview.png` | Evidencia algunas vistas web/móvil y demos locales; no debe etiquetarse como captura de producción sin procedencia confirmada. |
| Marca | `docs/BRAND_GUIDELINES.md`, `frontend/public/logo.png` | Conserva la referencia al logo original y las decisiones conocidas; no contiene todas las normas del libro oficial. |

## Pendientes que requieren material externo

1. Copia de consulta del anteproyecto ya entregado, o confirmación del profesor sobre sus secciones, para validar la lista sin alterar el original.
2. Libro de marca oficial completo, incluidos CMYK/perfil de impresión, misión/valores y reglas geométricas del logotipo.
3. Catálogo aprobado de RF/RNF y HU con identificadores originales, prioridades, roles, criterios de aceptación y enlaces cruzados.
4. Cronograma fuente con fecha base, actividades, duración, relaciones, entregables y estados auténticos. El avance del 9 de diciembre deberá evaluarse después de esa fecha.
5. Capturas originales del anteproyecto para distinguir mockups conceptuales de capturas actuales de software.

No se reemplaza ni modifica el anteproyecto, no se inventan aprobaciones académicas y no se atribuyen estados futuros a fechas pasadas.
