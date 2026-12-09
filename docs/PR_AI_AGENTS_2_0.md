Los perfiles existentes dependían del AI Hub y de preguntas manuales. Este cambio integra los nueve perfiles en los módulos de propietario y taller, y añade activadores de dominio y un worker persistente sobre las tablas actuales de PostgreSQL.

AG-04 calcula vencimientos desde intervalos con fuente o configurados por el propietario, inicializa planes desde mantenimientos finalizados y resuelve alertas al registrar el servicio. Los cálculos permanecen disponibles sin DeepSeek. Las explicaciones generativas usan el orquestador, minimización y aprobación de modelos existentes.

Las tareas tienen claves deterministas, firma HMAC, revalidación de usuario/recurso/documentos, leases recuperables, tres intentos y presupuesto diario por solicitante. Los resultados aparecen dentro del módulo; el AI Hub se convierte en actividad, sin mostrar un chat. Las herramientas anteriores se agrupan como revisión manual secundaria. Administración consulta metadatos, errores y tokens, sin respuestas de terceros. El motor no necesita preguntas del usuario y conserva el orquestador anterior como integración de backend.

Se conserva el catálogo AG-01 a AG-28, PostgreSQL/Supabase y la identidad visual. No se agregan agentes, proveedores, tablas, migraciones ni infraestructura. AG-06 conserva el alcance de metadatos; no se presenta como OCR.

Validación: backend 404 pruebas aprobadas y 17 integraciones omitidas; frontend 88 aprobadas y repetición final de 10 casos contextuales; compilación de ambos proyectos, typecheck frontend y una prueba Chromium móvil aprobada con capturas sintéticas. Los comandos, resultados y límites están en `docs/AI_AGENTS_2_0.md`. Se limita jsdom a dos workers para reducir contención sin aumentar timeouts.

Pendientes: demostrar ocho llamadas reales a DeepSeek con logs en Supabase, ejecutar las integraciones PostgreSQL omitidas y verificar el riesgo de acceso directo/RLS documentado previamente. La captura de navegador usa respuestas HTTP sintéticas y no demuestra persistencia ni una invocación real del proveedor. No se afirma cumplimiento FWD completo ni se habilita n8n como parte de esta entrega.
