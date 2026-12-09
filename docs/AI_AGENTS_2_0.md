# ENGRAIN AI Agents 2.0

## Auditoría anterior a los cambios

Revisión de código sobre `ray`, commit `11c0221`, el 9 de diciembre de 2026. No se consultaron credenciales, filas de Supabase ni proveedores externos en esta auditoría. Hay **nueve perfiles generativos implementados**, no nueve agentes verificados en vivo. AG-10 es un flujo de triage independiente; no se añade al conteo de perfiles DeepSeek. El catálogo AG-01 a AG-28 se conserva.

El árbol de trabajo ya tenía cambios locales de autenticación, ejemplos de configuración, OpenAPI y contrato, además de borradores de privacidad. Se preservan y se excluyen del commit de esta entrega; únicamente se incorporan las secciones nuevas correspondientes a AI Agents 2.0 en los archivos compartidos. Las pruebas se ejecutan sobre el árbol de trabajo disponible.

Todos los perfiles siguientes ya utilizan `POST /api/v1/ai/chat`, `agent.catalog.ts`, `agent-orchestrator.service.ts`, herramientas autorizadas y persistencia transaccional de `AIQueryLog`, `AIMessage` y `AIResponseSource`. Su invocación externa depende de credenciales de servidor, minimización aprobada y modelo ACTIVE. La ruta `/ai/agents/:id/execute` tiene resúmenes locales y no acredita una llamada al LLM.

| ID / perfil existente | Función y estado comprobado en código | Módulo y activador propuestos | Datos / acción | Permisos y riesgos |
| --- | --- | --- | --- | --- |
| AG-02 `vehicle-knowledge-assistant` | RAG con citas; DeepSeek condicional | Ficha técnica / documento indexado o apertura contextual | Fragmentos READY autorizados; explicación citada | Acceso al vehículo y documentos; prompt injection, falta de corpus |
| AG-03 `vehicle-diagnostic` | Interpretación DTC condicional | Diagnósticos / lectura guardada | Escaneos y catálogo; explicación sin controlar módulos | Acceso al vehículo; distinguir simulación, no certificar diagnósticos |
| AG-04 `maintenance` | Consultas de historial e intervalos; recordatorios deterministas existentes | Mi Garaje y mantenimiento / kilometraje, mantenimiento finalizado y revisión programada | Vencimientos con fuente y kilometraje conocido; alerta interna y explicación | Propietario actual o acceso de servicio; consentimiento, intervalos desconocidos |
| AG-05 `vehicle-history` | Resumen y cobertura; análisis local de inconsistencias | Historial / nuevo registro, kilometraje y apertura | Eventos, lecturas e integridad; hallazgos para revisión | Acceso vigente; historial vacío nunca significa historial limpio |
| AG-06 `evidence-reviewer` | **Solo metadatos**, no OCR ni lectura binaria | Evidencias / archivo registrado y apertura | Tipos y vínculos; resumen de documentación disponible | Acceso vigente; no enviar archivos ni fingir extracción documental |
| AG-07 `workshop-assistant` | Resumen de órdenes por organización | Taller y órdenes / cambio de orden y apertura | Órdenes autorizadas, pendientes; resumen operativo | SUPER_ADMIN o membresía activa WORKSHOP_ADMIN/MECHANIC; aislamiento entre talleres |
| AG-08 `vehicle-research` | Consulta estudios existentes; no nueva consulta institucional implícita | Información del vehículo / datos actualizados y apertura | Estudio disponible y procedencia; límites de fuente | Acceso al vehículo/estudio; datos legales sensibles y costos de proveedor |
| AG-09 `vehicle-purchase-advisor` | Revisión de registros disponibles | Expediente / acción contextual | Historial, documentos y estudio; lista de comprobaciones | Acceso vigente; no garantizar propiedad, estado ni ausencia de gravámenes |
| AG-12 `digital-passport-assistant` | Resumen autorizado, no publica pasaportes | Pasaporte / apertura contextual | Secciones consultables; resumen y limitaciones | Acceso vigente; no crear grants ni compartir automáticamente |

Archivos revisados: `backend/src/modules/agents/{agent.catalog,agent.router,agent.execution,agent.tools,agent-orchestrator.service,agent.schedules}.ts`, `backend/src/modules/ai/deepseek.provider.ts`, `backend/src/modules/maintenances/{preventive-reminders,maintenance.controller,maintenance.schemas}.ts`, `backend/src/modules/automation/n8n-workflows.service.ts`, `backend/src/modules/trust/trust.service.ts`, `backend/src/modules/work-orders/work-order.controller.ts`, `backend/prisma/schema.prisma`, componentes `frontend/src/components/ai/`, `OwnerOverviewPage.tsx` y `OwnerPreventiveMaintenancePanel.tsx`.

## Decisiones

- Trabajar en la rama existente `ray`, según la instrucción del usuario; no crear una rama adicional.
- Integrar frontend y backend existentes. No añadir agentes, proveedores, Redis, microservicios ni bases de datos.
- Las reglas de dominio calculan alertas y vencimientos. El LLM solo interpreta fuentes autorizadas; no cambia registros técnicos, permisos ni órdenes.
- Reutilizar `AIQueryLog` para tareas contextualizadas, con identificador determinista, estado, intentos y lease en metadata. Las respuestas generativas conservan sus mensajes y citas existentes. No se requiere una tabla de cola paralela.
- Procesar únicamente trabajos con usuario/recurso autorizados; comprobar otra vez permisos al ejecutar y al consultar resultados. Tareas confirmadas en PostgreSQL sobreviven reinicios.
- Detectar cambios con revisiones del contexto y reutilizar resultados. El montaje de un módulo consulta el servidor, no ejecuta un LLM en cada render.
- Mantener n8n opcional; sus tres workflows actuales no son una dependencia para esta integración.
- No retomar la configuración de staging ni ejecutar cambios destructivos en producción.

## Evidencia pendiente

No hay evidencia de ocho ejecuciones reales completas para esta entrega. Las capturas, llamadas a DeepSeek y filas de Supabase deben comprobarse con sesiones y datos autorizados. Las pruebas unitarias con dobles no sustituyen esos recorridos. No afirmar extracción OCR, ejecución n8n o conexión física OBD2 inexistentes.

## Implementación

### Integración por módulo

| Vista | Perfil / comportamiento |
| --- | --- |
| Inicio y Mi Garaje | AG-04: cálculo preventivo, datos faltantes y última lectura válida. Visible en escritorio y móvil. |
| Mantenimiento, historial y planes preventivos | AG-04: revisión sin pregunta; fuente, último servicio, intervalo, próximo vencimiento y distancia restante. |
| Expediente → Línea de tiempo | AG-05: resumen automático. Acciones contextuales para AG-06 (metadatos de evidencia) y AG-09 (comprobaciones de compra). |
| Expediente → Diagnósticos y Scanner | AG-03: interpretación contextual; cada lectura guardada también encola una revisión. Las simulaciones permanecen identificadas. |
| Expediente → Ficha técnica | AG-08: resume estudios guardados, sin nuevas consultas facturables al proveedor. AG-02 se activa con «Consultar conocimiento técnico documentado». |
| Pasaporte | AG-12: resumen interno; no crea enlaces ni cambia visibilidad. |
| Inicio del taller y órdenes | AG-07: contexto de organización seleccionada y membresía comprobada. Un cierre también activa revisión de historial y metadatos de evidencia. |
| Actividad IA del propietario/taller | Últimas tareas, estados, errores y tokens. Se retiran el chat y los formularios manuales anteriores. El propietario selecciona vehículo y área para ver resultados contextuales; el taller conserva su recepción operativa. |
| Administración, resumen y agentes | Metadatos de tareas del sistema, sin respuestas/preguntas de terceros; cada consulta se audita. |

### Activadores reales

Los hooks escriben tareas **dentro de la transacción de dominio**, después de guardar el registro. El worker solo las observa tras commit:

- Registro de vehículo → AG-04.
- Registro de kilometraje → AG-04 y AG-05.
- Finalización de mantenimiento → AG-04 y AG-05; recálculo determinista de planes relacionados.
- Cierre de orden → AG-05 y AG-06; AG-07 para el taller autorizado. Solo se reconocen conceptos efectivamente completados, no el título de recepción como prueba de trabajo realizado.
- Evidencia guardada → AG-06, limitado a metadatos.
- Documento VEHICLE indexado → AG-02; el documento debe estar autorizado y disponible para recuperación.
- Lectura OBD2 guardada → AG-03.
- Apertura contextual → comprueba revisión del recurso y reutiliza un resultado válido. No depende de una pregunta del usuario.
- Revisión horaria → solo planes activos con consentimiento y propietario actual. Recorre lotes de 200, conserva cursor en auditoría y continúa lotes siguientes cada minuto. No enumera indiscriminadamente todos los vehículos.

### Persistencia, autorización y consumo

`contextual.queue.ts`, `contextual.service.ts` y `contextual.runtime.ts` reutilizan `AIQueryLog`. Las tareas se distinguen con `metadata.kind=CONTEXTUAL_AGENT_TASK`, **sin inventar un modelo de IA ni contabilizarlas como respuestas generativas**. Los mensajes/citas reales conservan sus tablas y bitácoras actuales. No cambia Prisma ni se necesita una migración.

La clave determinista reúne solicitante, agente, recurso y revisión. La revisión considera eventos, documentos, evidencias, diagnósticos, estudios, planes, permisos y estado de los modelos. Cada tarea tiene intentos, próximo intento y lease con token. El claim y el presupuesto se serializan con un advisory lock transaccional por solicitante; la llamada externa se realiza fuera de esa transacción. Hay hasta tres intentos, con espera de uno a tres minutos. Una lease vencida puede recuperarse por otra instancia; si ya existe una respuesta comprometida del orquestador se reutiliza sin repetirla.

El motor no espera preguntas ni mensajes del usuario. Detecta condiciones mediante código de negocio y ejecuta tareas persistentes con instrucciones técnicas controladas por el servidor. Reutiliza el acceso al modelo y la persistencia del orquestador existente; el nombre interno de su método `chat` no implica dependencia de una interfaz conversacional. El endpoint anterior se conserva por compatibilidad, sin mostrarse en el centro de actividad.

Los metadatos se firman con HMAC mediante una clave derivada, con propósito separado, del secreto JWT de servidor existente. Se rechazan trabajos sin firma o con actor/recurso/resultado alterados; no se comparte la firma con el navegador. Esto no sustituye corregir y verificar los permisos/RLS de Supabase. Rotar ese secreto invalida las firmas anteriores y requiere revisar las tareas afectadas.

«Actualizar kilometraje» utiliza el endpoint existente `POST /vehicles/:id/mileage-logs` por una acción explícita del propietario; la IA no modifica el odómetro. Solo muestra confirmación tras recibir el identificador de la lectura y el resultado de consistencia del servidor. Una discrepancia conserva la lectura válida anterior para cálculos. Los componentes padre vuelven a consultar la ficha para mantener coherentes las cifras visibles.

Se verifica cuenta activa, rol, vehículo y organización al ejecutar, antes de entregar resultados y al recuperarlos. También se revalida el acceso a documentos RAG citados; mantener acceso al vehículo no autoriza automáticamente un documento de una organización que ya no está disponible.

El límite predeterminado es de **ocho reservas de ejecución por usuario y día UTC**, incluidos reintentos; puede modificarse de 1 a 30. Cada reserva conserva además los límites ya existentes de llamadas, herramientas, contexto, timeout y tokens. Los casos sin datos preventivos suficientes y AG-02 sin fuentes RAG autorizadas no gastan una llamada generativa. Un fallo externo conserva el cálculo y se presenta como procesamiento local, con su motivo. Se registran tokens reportados; no se inventan importes sin tarifas configuradas.

Solo una tarea del mismo solicitante/agente/recurso puede mantener una lease activa. Si el evento y la apertura del módulo generan tareas distintas pero una revisión equivalente, la segunda reutiliza el resultado firmado y libera la reserva no utilizada. La interfaz identifica la reutilización y no vuelve a atribuir sus tokens a una nueva llamada. Los bloqueos previos por falta de credenciales, minimización o modelo aprobado tampoco consumen una reserva del proveedor.

### Configuración

No se agregan secretos, proveedores ni servicios. Se conservan DeepSeek y el registro ACTIVE existente.

| Variable opcional de backend | Predeterminado | Propósito |
| --- | --- | --- |
| `AI_CONTEXTUAL_ENABLED` | `true`, excepto pruebas (`false`) | Activa hooks y worker persistente. `false` detiene la automatización; quedan disponibles los cálculos de consulta. |
| `AI_CONTEXTUAL_DAILY_LIMIT` | `8` | Reservas diarias máximas por solicitante. |
| `PREVENTIVE_WARNING_KM` | `500` | Umbral de proximidad; **no es un intervalo de servicio**. |
| `PREVENTIVE_WARNING_DAYS` | `30` | Anticipación de aviso por fecha, no frecuencia de mantenimiento. |

El procesamiento externo sigue exigiendo `DEEPSEEK_API_KEY`, `DEEPSEEK_EXTERNAL_DATA_MINIMIZATION_APPROVED=true` y modelo/versión ACTIVE. Sin estas condiciones se conserva el resultado local, identificado correctamente. Ninguna variable `VITE_` contiene secretos.

### AG-04 reproducible

1. Usar un vehículo y usuario autorizados con datos sintéticos para la demostración.
2. Registrar y finalizar un cambio de aceite declarado a 40.000 km.
3. Registrar un plan personalizado «Cambio de aceite» de 8.000 km. Si no se especificó un próximo kilometraje, se inicializa a 48.000 km desde ese servicio real del sistema; sin historial suficiente queda desconocido.
4. Registrar kilometraje 46.900. El panel muestra 1.100 km restantes. Para que este ejemplo también active proximidad, configurar `PREVENTIVE_WARNING_KM=1500`; con el umbral predeterminado de 500 aún no se considera próximo. Son cifras sintéticas, no una recomendación universal.
5. Activar voluntariamente los recordatorios en el plan para comprobar la notificación interna. La explicación y el cálculo no dependen de enviar un correo ni de n8n.
6. Registrar el nuevo cambio a 48.000 km. En taller, marcar como completado el concepto del servicio y cerrar la orden mediante la acción humana existente. El próximo objetivo pasa a 56.000 km y las alertas anteriores quedan resueltas. No se convierten declaraciones propias en servicios certificados.

Los planes externos requieren una expectativa activa revisada (`sourceVerifiedAt`), con fuente, servicio e intervalos coincidentes. Una URL pegada por sí sola no valida un intervalo de fabricante. Los registros atrasados no retroceden los vencimientos. Las lecturas simuladas o con inconsistencias no actualizan el kilometraje válido del cálculo.

### Pruebas y capturas

Comandos reproducibles:

```bash
npm test
npm --prefix backend run build
npm --prefix frontend run lint
npm --prefix frontend run build
npm --prefix frontend run test:e2e -- e2e/contextual-agents.spec.ts
```

En Windows puede seleccionarse el Chrome instalado mediante `ENGRAIN_BROWSER_EXECUTABLE`. No se instalaron paquetes nuevos. `frontend` utiliza `tsc --noEmit` como su comando `lint`; no se presenta ese comando como una auditoría ESLint.

Se limita Vitest frontend a dos workers de jsdom para evitar contención en la computadora de desarrollo. Una ejecución simultánea con compilaciones produjo timeouts en cinco pruebas; la repetición acotada pasó. No se ampliaron timeouts ni se omitieron assertions para resolverlo.

Las pruebas nuevas comprueban perfiles existentes y fallback, permisos por recurso y taller, revocación, fuentes RAG revocadas, reutilización de respuestas, leases, firma de trabajos y resultados, presupuesto, reintentos, datos faltantes, simulación, fuentes de intervalos, recálculo y resolución de alertas. Las pruebas HTTP incluyen JWT, esquema estricto y rechazo de prompts/roles arbitrarios. Los dobles de Prisma no prueban persistencia física ni la semántica del advisory lock en una conexión real.

Resultados locales del 9 de diciembre de 2026:

| Verificación | Resultado |
| --- | --- |
| Vitest backend, última suite completa | **408 aprobadas, 0 fallidas, 17 omitidas**; 77 archivos aprobados y 3 suites de integración condicionadas. |
| Vitest frontend, última suite completa | **90 aprobadas, 0 fallidas, 0 omitidas**, con dos workers. |
| Repetición del componente contextual después de los ajustes finales | **10 aprobadas**, incluido registro explícito de kilometraje, discrepancia y resultado reutilizado. |
| Build backend | **Aprobado**, TypeScript estricto. |
| Typecheck frontend (`lint`) y build React/Vite | **Aprobados**. El build advierte sobre chunks grandes y comentarios de dependencias; no se modificaron dependencias para ocultar esas advertencias. |
| Chromium, `contextual-agents.spec.ts` | **1 aprobada**: panel móvil, recarga y ausencia de desbordamiento horizontal, con contrato HTTP sintético. |
| Supabase real / ocho llamadas reales DeepSeek / n8n | **No ejecutados ni acreditados en esta entrega**. |

El aviso jsdom sobre `HTMLCanvasElement.getContext` aparece en pruebas existentes de QR; las suites aprobadas no presentan errores no controlados. No se instalaron dependencias de canvas.

Capturas obtenidas de React ejecutándose en Chromium con **datos sintéticos y respuestas HTTP de prueba**, no de producción ni de una llamada real a DeepSeek:

- [Móvil, panel preventivo](evidence/ai-agents-2-0-mobile-synthetic.png).
- [Escritorio, panel preventivo](evidence/ai-agents-2-0-desktop-synthetic.png).

### Límites de entrega

- Las 17 pruebas de integración PostgreSQL previamente omitidas siguen requiriendo un destino aislado y no se ejecutan contra producción.
- No se accedió a cuentas de usuarios ni se crearon datos en producción durante esta implementación. No se reanudó staging.
- No se han demostrado ocho ejecuciones reales de DeepSeek con persistencia en Supabase. El código y las pruebas con dobles no bastan para declarar ese requisito completado.
- No se implementó OCR ni clasificación del contenido binario: AG-06 conserva su alcance real de metadatos. Tampoco se agregaron agentes de facturas, inventario o citas inexistentes.
- Los correos y los tres workflows n8n existentes conservan su configuración y verificación pendientes; esta entrega no afirma que se hayan ejecutado.
- El riesgo de acceso directo Supabase documentado en `docs/security/SUPABASE_ACCESS_REVIEW.md` requiere verificación actual y corrección independiente. Las firmas de tareas son defensa adicional, no una resolución de ese hallazgo.
- Para una cola de gran volumen se debe medir e indexar el acceso JSON de tareas; esta implementación prioriza reutilizar el esquema del MVP sin otra infraestructura.

## Verificación posterior en el entorno existente

Después de integrar y desplegar el PR, usar las cuentas y recursos autorizados existentes. No reanudar staging como condición de esta tarea ni solicitar claves por chat. Abrir los módulos de la tabla anterior y comprobar «Actividad IA» y el resultado contextual: debe identificar DeepSeek, fuentes válidas y revisión humana cuando corresponda. Una respuesta local o reutilizada no acredita una nueva llamada generativa.

Para localizar ejecuciones generativas con referencias, esta consulta es solo lectura y devuelve conteos por perfil, sin información personal:

```sql
SELECT metadata->>'agentId' AS perfil, COUNT(*) AS consultas_con_fuentes
FROM ai_query_logs
WHERE provider = 'DEEPSEEK'
  AND status = 'COMPLETED'
  AND metadata->>'contextualTaskId' IS NOT NULL
  AND "responseMessageId" IS NOT NULL
  AND "retrievalCount" > 0
GROUP BY metadata->>'agentId';
```

El conteo ayuda a localizar evidencia; no sustituye revisar un caso útil, sus fuentes, permisos, resultado visible y manejo de error por cada agente. AG-02 requiere documentos realmente indexados y citados. Hasta completar esos recorridos, el requisito académico de ocho agentes demostrados continúa **sin verificar en vivo**.


### Ajustes de asistencia y ficha vehicular

El acceso «Abrir asistencia» del inicio lleva a `/owner/ai-hub?vehicleId=...`, donde se ejecuta la inspección contextual del vehículo autorizado. No redirige a Scanner. El centro ya no monta los agentes manuales ni campos de conversación. Las pantallas de registro y expediente no solicitan VIN: el backend lo completa desde una respuesta verificada de Egobytes, incluso desde el informe privado guardado, sin repetir consultas pagadas. Se retira el bloque independiente «Historial de instituciones» del expediente, conservando los datos y las limitaciones realmente devueltos por Egobytes. No se afirma que el proveedor cubra una consulta oficial COSEVI.

Verificación de estos ajustes: `ai-hub.spec.ts` tiene **dos recorridos Chromium aprobados** con respuestas sintéticas: acceso desde inicio a asistencia sin chat, cambio de área y vista móvil; recuperación del VIN desde informe guardado, recarga sin nueva consulta pagada y ausencia de formulario VIN y bloque institucional duplicado. El controlador de informes y la identificación vehicular tienen **17 pruebas dirigidas aprobadas**, incluyendo aislamiento, placa cambiada, VIN inválido, conservación de un VIN existente e idempotencia. Las pruebas no acreditan una nueva consulta real a Egobytes ni una llamada real a DeepSeek.
