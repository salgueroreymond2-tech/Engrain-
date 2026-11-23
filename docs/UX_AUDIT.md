# Auditoría UX y estado de correcciones

## Hallazgos iniciales

- El tema global empezaba en modo sistema y usaba superficies blancas y una paleta anterior.
- El PNG de origen del logotipo tiene fondo claro opaco.
- La lista de garaje mostraba un formulario que cerraba con un toast sin crear ningún vehículo.
- El cliente frontend no desempaquetaba las respuestas `{ vehicles }` / `{ vehicle }` que devuelve el backend.
- El pasaporte podía convertir un error real de API en el token fijo `demo-token-123`.
- La respuesta real de creación de pasaporte está envuelta como `{ passport }`; el cliente no desempaquetaba ese objeto.
- El PATCH de pasaporte estaba conectado a la revocación y revocaba cuando el usuario cambiaba visibilidad.
- La navegación incluía un pasaporte hardcodeado, una campana sin acción y un conteo de órdenes ficticio.

## Correcciones aplicadas en esta iteración

- Tema oscuro por defecto con tokens Automotive Premium Dark y modo claro secundario.
- Variantes transparentes derivadas del logo original; isotipo para menú compacto y favicon.
- Formulario guiado de cinco pasos: catálogo, año/versión, color/foto, VIN/placa/kilometraje y confirmación.
- Persistencia real del color exterior y enlace opcional a año modelo/versión, con comprobación del lado servidor.
- Carga/lectura/eliminación de fotos privadas con límite y comprobación de firma, hash SHA-256, permisos, URL firmada temporal y auditoría.
- El catálogo no hace autovínculos por similitud y no muestra imágenes sin licencia o sin coincidencia exacta de año/versión.
- Envoltorios de respuestas de vehículos y pasaportes corregidos.
- El QR se genera desde una URL real del pasaporte, permite PNG y se etiqueta como local si falta un dominio HTTPS público.
- Se eliminó el fallback de token demo ante fallos reales; los tokens demo sólo aparecen en modo demo explícito.
- PATCH de pasaporte actualiza visibilidad; los enlaces revocados no se pueden reactivar. La visibilidad privada no muestra QR ni link.
- Se retiraron controles decorativos de navbar y datos hardcodeados de navegación.

## Pendiente de verificación externa

- El dominio HTTPS real del frontend y el QR desde un segundo teléfono.
- Una foto cargada contra el bucket Supabase privado y su URL firmada en el entorno desplegado.
- La migración aditiva `20261122170000_vehicle_photo_color` debe aplicarse en el entorno previsto antes de probar color/fotos contra Supabase. No se aplicó durante esta iteración.
- La revisión visual con referencia aprobada; no se adjuntó una imagen nueva en este mensaje.
- Conversión completa de páginas heredadas a Material Symbols; las pantallas existentes aún usan Lucide.
