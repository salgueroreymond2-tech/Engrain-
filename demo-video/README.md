# Demo-video ENGRAIN

Este paquete graba una navegación real del frontend local con Playwright y Edge/Chrome. El modo usado es la sesión demo del propio frontend; no se hace login con credenciales ni se crean registros de backend.

## Requisitos

- Node.js 22.
- Dependencias de `frontend/` instaladas.
- Frontend local accesible, por defecto `http://127.0.0.1:5173`.
- Microsoft Edge o Google Chrome instalado.
- FFmpeg opcional para convertir la grabación a H.264 MP4.

## Grabar

Desde la raíz del repositorio:

```powershell
npm --prefix frontend run dev
node demo-video/scripts/record-demo.mjs
```

El script captura una versión principal y otra corta. Para generar solo una:

```powershell
node demo-video/scripts/record-demo.mjs --long-only
node demo-video/scripts/record-demo.mjs --short-only
```

Si la app se sirve en otra dirección, define `ENGRAIN_DEMO_URL`. Si el navegador o FFmpeg están instalados fuera de las rutas usuales, define `ENGRAIN_BROWSER_PATH` o `FFMPEG_PATH`.

Las grabaciones se escriben en `recordings/`; si FFmpeg está disponible, también se genera un MP4 sin audio en `exports/`. El script no incorpora voz ni música. Usa [narration.md](narration.md) para grabar la narración en Clipchamp.

## Límites de esta demostración

El recorrido muestra componentes del frontend en modo demo, no un flujo end-to-end respaldado por la base de datos. Los datos del propietario, del taller y del OBD2 son ficticios y deben conservar sus etiquetas demo/simulado. No se presenta la consulta de instituciones como automatizada, ni el pasaporte local como enlace público verificado, ni Jev como una respuesta real.

Revisa [storyboard.md](storyboard.md) antes de presentar el video y no retires las etiquetas de demostración.


## Archivo de entrega

La version completa generada esta en recordings/ENGRAIN_Demo_Oficial_1080p.webm: 2:32, 1920 x 1080, 25 fps y sin pista de audio. El recorrido utiliza la sesion local de demostracion. El FFmpeg incluido por Playwright no ofrece H.264; el archivo se conserva en WebM. Para MP4, usar Clipchamp u otro conversor con H.264 y agregar la narracion de narration.md.
