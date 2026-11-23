# Progreso de frontend — Engrain 5.1

Fecha: 22 de noviembre de 2026. Rama: `ray`.

## Hecho en esta iteración

- Tema Warm Beige Premium con fondo `#D8C8B3`, tarjetas `#F5EFE7`, sidebar grafito `#202830`, turquesa `#00B8A9`; el modo oscuro queda como alternativa. Foco visible y `prefers-reduced-motion` se conservan.
- Variantes transparentes de marca derivadas del PNG original; variante horizontal y recorte de isotipo para menú compacto.
- Navbar sin pasaporte ficticio, campana vacía ni selector de rol fuera del modo demo.
- Sidebar sin contadores hardcodeados ni panel IA que no navegaba a una vista.
- Garaje conectado al backend con respuestas normalizadas; formulario guiado de cinco pasos y acceso opcional al catálogo existente.
- Selección de colores accesible por nombre; color personalizado permitido.
- Foto personal con preview, reemplazo y eliminación; límites MIME/tamaño del frontend. En modo demo se persiste localmente y se identifica como demo.
- Referencias de catálogo sujetas a licencia y coincidencia exacta del año modelo o versión.
- Dashboard con imagen de vehículo, color declarado y cuatro rutas operativas.
- Pasaporte: token real desempaquetado, sin fallback silencioso, QR client-side, descarga PNG, copia/compartir y vigencia mostrada cuando la API la informa.
- Diagnósticos de propietario y taller consultan el historial autorizado por vehículo; fallos de carga son visibles y las lecturas simuladas conservan esa procedencia.
- Se corrigió el cliente de diagnóstico para consultar la ruta vigente por vehículo y pedir explicaciones sólo al endpoint autorizado; el taller muestra el historial del vehículo seleccionado.
- El panel del taller calcula actividad desde órdenes existentes y ofrece colas operativas sin cifras de demo mezcladas con información real.
- Landing, navegación, formularios y dashboards adaptados a la paleta Warm Beige; navegación lateral conserva grafito.
- Verificación local E2E: 9 pruebas aprobadas, incluyendo cinco vistas auditadas con axe, prueba de tokens/tema y responsive entre 320 px y 1440 px.

## Integración pendiente

- Aplicar la migración aditiva en la base de datos de desarrollo/hackathon para persistir color y metadatos privados de foto; esta iteración no ejecutó migraciones remotas.
- Probar la carga real de una foto en Supabase y el URL firmado en un navegador con credenciales de la aplicación.
- Configurar `VITE_PUBLIC_APP_URL` HTTPS desplegado para validar el QR desde otro teléfono. Un QR local sólo abre en el mismo host/dispositivo accesible.
- Comparar con la referencia visual aprobada; no venía adjunta al mensaje de implementación. Las capturas locales responsive sí fueron revisadas.
- Material Symbols se habilitó y se usa en componentes nuevos; la migración de toda la iconografía heredada queda pendiente.

## Vistas

- `frontend/src/pages/owner/garage`: formulario, gestión de fotos, fichas del catálogo/vehículos.
- `frontend/src/pages/owner`: dashboard de propietario.
- `frontend/src/pages/owner/passport`: generación y gestión de enlace/QR.
