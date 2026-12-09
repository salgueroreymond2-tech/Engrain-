Los perfiles existentes dependían del AI Hub y de preguntas manuales. Este cambio integra los nueve perfiles en los módulos de propietario y taller, y añade activadores de dominio y un worker persistente sobre las tablas actuales de PostgreSQL.

AG-04 calcula vencimientos desde intervalos con fuente o configurados por el propietario, inicializa planes desde mantenimientos finalizados y resuelve alertas al registrar el servicio. Los cálculos permanecen disponibles sin DeepSeek. Las explicaciones generativas usan el orquestador, minimización y aprobación de modelos existentes.

Las tareas tienen claves deterministas, firma HMAC, revalidación de usuario/recurso/documentos, leases recuperables, tres intentos y presupuesto diario por solicitante. Los resultados aparecen dentro del módulo; el AI Hub se convierte en actividad, sin mostrar un chat. Se retiran también los formularios manuales anteriores del centro. Administración consulta metadatos, errores y tokens, sin respuestas de terceros. El motor no necesita preguntas del usuario y conserva el orquestador anterior como integración de backend.

Se conserva el catálogo AG-01 a AG-28, PostgreSQL/Supabase y la identidad visual. No se agregan agentes, proveedores, tablas, migraciones ni infraestructura. AG-06 conserva el alcance de metadatos; no se presenta como OCR.

Validación: backend 408 pruebas aprobadas y 17 integraciones omitidas; frontend 90 aprobadas; compilación de ambos proyectos y typecheck frontend. Dos recorridos Chromium comprueban asistencia sin chat y recuperación del VIN guardado sin otra consulta pagada, con contrato HTTP sintético. La prueba contextual previa generó capturas sintéticas de escritorio y móvil. Los comandos, resultados y límites están en `docs/AI_AGENTS_2_0.md`. Se limita jsdom a dos workers para reducir contención sin aumentar timeouts.

Pendientes: demostrar ocho llamadas reales a DeepSeek con logs en Supabase, ejecutar las integraciones PostgreSQL omitidas y verificar el riesgo de acceso directo/RLS documentado previamente. La captura de navegador usa respuestas HTTP sintéticas y no demuestra persistencia ni una invocación real del proveedor. No se afirma cumplimiento FWD completo ni se habilita n8n como parte de esta entrega.


El acceso de asistencia del inicio abre los resultados contextuales del vehículo seleccionado. La ficha y el registro dejan de pedir VIN y la sincronización autenticada desde informes guardados completa la ficha sin otra consulta pagada. Se elimina el bloque institucional duplicado del expediente, conservando la información realmente devuelta por Egobytes y sus límites. Los modales de mantenimiento ahora tienen fondo opaco y altura adaptable a ambos temas y tamaños de pantalla.
