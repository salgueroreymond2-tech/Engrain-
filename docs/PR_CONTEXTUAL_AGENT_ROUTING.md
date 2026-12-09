Las tareas automáticas podían seleccionar DeepSeek Pro por palabras presentes en las instrucciones internas. Con Flash aprobado y Pro pendiente, AG-05 terminaba localmente con `AI_MODEL_NOT_APPROVED`. La lista de actividad se cargaba una sola vez, por lo que una tarea ya terminada podía seguir mostrándose «En cola».

Las tareas contextuales usan ahora el modelo estándar configurado, con la misma comprobación de proveedor, identificador, versión y estado ACTIVE. Las consultas conversacionales explícitas conservan su selección de nivel. No se activa Pro ni se modifican aprobaciones. La política de selección forma parte de la revisión de caché para que una nueva inspección no reutilice la ejecución bloqueada anterior. Los registros históricos se conservan.

La actividad consulta periódicamente el estado mientras hay tareas pendientes, deja de hacerlo cuando terminan y permite actualización manual. Los resultados locales muestran motivos en español, sin presentarse como análisis generativos completados. Los códigos quedan disponibles en un detalle técnico.

La inspección de producción fue de solo lectura: Flash ACTIVE; Pro PENDING_REVIEW; clave configurada, minimización aprobada y worker habilitado. Se encontró una ejecución contextual registrada con proveedor DEEPSEEK y cuatro locales. No se leyeron preguntas, respuestas ni datos de vehículos; no se modificaron credenciales ni modelos.

AG-04 conserva su bloqueo por datos insuficientes: necesita un plan con fuente o personalizado y los datos válidos de kilometraje/fecha necesarios. No se inventan intervalos ni lecturas para forzar una llamada.

Validación: pruebas de selección del modelo, rechazo de modelos no aprobados, caché/cola contextual y actualización de actividad; compilación de backend, TypeScript y build frontend. La verificación de este ajuste no supone haber demostrado los ocho agentes con llamadas reales.
