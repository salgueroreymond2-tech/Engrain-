# Engrain RAG

Engrain RAG responde consultas automotrices usando únicamente conocimiento y registros que el solicitante está autorizado a leer. Es un módulo de sólo lectura respecto de vehículos, mantenimientos, diagnósticos y evidencias.

## Flujo

1. Un usuario autorizado ingesta texto de un manual, catálogo, factura o evidencia textual.
2. `TextExtractionService` normaliza texto y detecta señales de prompt injection.
3. `ChunkingService` crea fragmentos deterministas con hash SHA-256.
4. `RetrievalService` primero usa PostgreSQL FTS (`tsvector` + GIN), con fallback léxico si la consulta contiene términos que no aparecen literalmente.
5. Se agrega historial autorizado de mantenimiento, órdenes, diagnósticos/DTC y metadatos de evidencias.
6. `CitationService` genera citas persistidas en `AIResponseSources`.
7. `DeepSeekService` genera una respuesta sólo si hay clave configurada; de otra forma `LOCAL_EVIDENCE` reconoce la evidencia disponible o su ausencia.

## Alcance y aislamiento

- `PLATFORM`: sólo `SUPER_ADMIN` puede ingerirlo; se puede recuperar por usuarios autenticados.
- `ORGANIZATION`: sólo administrador activo para ingesta y miembros activos para recuperación.
- `VEHICLE`: requiere `MANAGE` para ingesta y acceso vigente al vehículo para consultar.
- Una conversación pertenece a su usuario y se vuelve inaccesible si pierde el acceso al vehículo u organización asociados.

## DeepSeek

La integración usa el endpoint oficial `POST /chat/completions` con URL base `https://api.deepseek.com`, `DEEPSEEK_API_KEY` y `DEEPSEEK_MODEL`. La API oficial es compatible con el formato Chat Completions y actualmente documenta `deepseek-flash` como nombre de modelo de inicio. Consulte la [guía oficial de DeepSeek](https://api-docs.deepseek.com/en/) y la [referencia de Chat Completions](https://api-docs.deepseek.com/api/create-chat-completion/).

Nunca se expone la clave al cliente. El proveedor recibe sólo fragmentos ya autorizados y filtrados. Si falla, no se inventa una respuesta remota: se devuelve el fallback local con citas o una declaración explícita de falta de evidencia.

## Seguridad de instrucciones

El contenido recuperado se delimita como datos no confiables. Se filtran fragmentos que intentan sobrescribir instrucciones, personificar roles, revelar secretos, ejecutar comandos/herramientas o evadir controles. DeepSeek recibe una instrucción de sistema que prohíbe obedecer instrucciones encontradas dentro de fuentes. El filtrado reduce riesgo, pero no constituye una garantía absoluta: documentos no confiables deben revisarse antes de aceptarse como evidencia.

## Limitaciones MVP

- La carga es de texto autorizado; no se reciben binarios ni se extrae PDF binario en el servidor. Un PDF requiere texto extraído por el flujo autorizado y mantiene su hash en evidencias.
- `DocumentEmbeddings` y `EmbeddingService` están preparados, pero deshabilitados hasta incorporar un modelo local multilingüe validado. No se usa una base vectorial adicional.
- FTS `simple` prioriza coincidencia léxica. Se conserva fallback léxico para consultas naturales con palabras interrogativas o variaciones no presentes en el fragmento.
