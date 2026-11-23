# ENGRAIN — storyboard para video de demostración

Formato de captura: 1920 x 1080, 16:9, 25 fps. Duración prevista: 145-160 s.

| Escena | Duración | Ruta/acción | Texto en pantalla | Estado que se muestra | Grabación |
| --- | ---: | --- | --- | --- | --- |
| Apertura | 12 s | Placa editorial | “Cada vehículo tiene una historia.” / Driving Trust | Logo oficial; placa editorial, no pantalla de producto | Grabada por `record-demo.mjs` |
| Problema | 13 s | Placa editorial | “La información suele estar dispersa.” | Enunciado sin estadísticas inventadas | Grabada por `record-demo.mjs` |
| Portal propietario | 14 s | `/login` → botón Demo Propietario → `/owner` | “Vista de propietario · sesión local de demostración” | Sesión frontend local; los datos son ficticios y la app los identifica como demo | Grabada por Playwright |
| Mi garaje | 12 s | `/owner/garage` | Vehículos de ejemplo | Datos mock, fotografías ilustrativas con fuente/licencia en la ficha | Grabada por Playwright |
| Expediente | 14 s | Primer enlace Expediente en `/owner/garage` | Historial disponible | Historial de muestra del modo demo; no se presenta como historial real | Grabada por Playwright |
| Fuentes institucionales | 13 s | Panel en `/owner/vehicles/:id` | Hacienda · INS · DEKRA · COSEVI | Portales oficiales enlazados; consulta manual, sin resultados institucionales automáticos | Grabada por Playwright |
| Diagnóstico | 18 s | `/owner/diagnostics` | “Lectura OBD2 simulada” | DTC de ejemplo marcado SIMULADO; sin hardware Bluetooth/físico | Grabada por Playwright |
| Taller | 15 s | Botón “Ir a Taller” | Módulo de taller | Vista de demostración | Grabada por Playwright |
| Órdenes | 14 s | `/workshop/work-orders` | Órdenes de trabajo | Registros mock en sesión demo; no se modifican ni insertan datos | Grabada por Playwright |
| Cierre | 11 s | Placa editorial | “ENGRAIN · Driving Trust.” | Logo oficial; placa editorial | Grabada por `record-demo.mjs` |

Los tiempos son pausas de lectura. La duración final también incluye navegación, que el script mide y reporta.

## Escenas omitidas

- **Pasaporte QR público:** omitido. El modo demo puede generar enlaces locales basados en el almacenamiento del navegador; no demuestra que un enlace sea accesible desde una sesión externa ni que el backend lo haya autorizado.
- **Engrain AI / Jev:** omitido como resultado funcional. La vista demo contiene un ejemplo ilustrativo y no llama a Jev ni al backend; no se hará pasar por una evaluación real.
- **Consulta real de Hacienda, INS, DEKRA o COSEVI:** omitida. Los adaptadores del proyecto requieren portal manual; el video solo muestra los enlaces y su estado.
- **Conexión física OBD2:** omitida. El adaptador físico Bluetooth no se probó. Se muestra únicamente un diagnóstico de demostración, identificado como simulado.
- **Login contra Supabase:** omitido. El recorrido usa los botones locales de demostración, no una autenticación real.
