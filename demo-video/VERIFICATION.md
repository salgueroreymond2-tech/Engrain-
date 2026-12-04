# Verificacion del video ENGRAIN

## Archivo generado

- Ruta local: `recordings/ENGRAIN_Demo_Oficial_1080p.webm`
- Duracion medida: 151.96 s (2 min 32 s).
- Resolucion: 1920 x 1080, 16:9.
- Video: VP9, 25 fps, WebM.
- Audio: no incluido.
- Peso: aproximadamente 18.1 MB.

## Recorrido capturado

- Portal propietario y garage con vehiculos ficticios marcados como demo.
- Expediente vehicular y enlaces a Hacienda, INS, DEKRA y COSEVI. Las consultas institucionales son manuales y no muestran respuestas de esas entidades.
- Diagnostico OBD2 P0420 simulado, sin adaptador ni conexion Bluetooth.
- Panel Jev identificado como simulacion local, sin solicitud a un proveedor remoto.
- Consola del taller y ordenes de muestra.

## Comprobaciones

- `npm run build` del frontend: correcto. Vite informa un aviso de chunk principal grande.
- Grabacion Playwright: completada; cero errores de pagina.
- Se revisaron cuadros representativos del garage, expediente, diagnostico, taller y cierre.
- No se probo autenticacion real, base de datos, consultas institucionales reales, pasaporte publico ni hardware OBD2.

## Publicacion

El archivo queda local; no se publico en YouTube, Loom ni Vimeo. El FFmpeg instalado con Playwright no incluye codificacion H.264, por eso no se produjo MP4. Para agregar voz o crear MP4, usar el guion de `narration.md` y Clipchamp u otro editor con exportacion H.264.
