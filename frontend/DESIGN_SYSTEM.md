# ENGRAIN — Automotive Premium Dark

Sistema visual vigente para las vistas web de propietario y taller. Manrope se usa en títulos e Inter en lectura e interfaces; el modo oscuro es el predeterminado y el modo claro permanece como preferencia secundaria.

## Tokens

| Token | Valor | Uso |
| --- | --- | --- |
| Fondo | `#101216` | Superficie principal, según la captura aprobada |
| Sidebar | `#111318` | Navegación y paneles de soporte |
| Tarjeta | `#1A1D25` | Contenido principal |
| Elevada | `#20242D` | Inputs, menús y tarjetas elevadas |
| Interactiva | `#292E38` | Hover y controles |
| Turquesa | `#00B8A9` | Acción y estado activo |
| Turquesa hover | `#009A8D` | Estado hover |
| Texto principal | `#F5F8FA` | Contenido principal |
| Texto secundario | `#C2CAD6` | Descripciones |
| Texto tenue | `#9AA6B6` | Metadatos |
| Borde | `#343A45` | Separación principal |
| Borde sutil | `#292E38` | Separación de baja jerarquía |

Tokens centralizados en `tailwind.config.js` y `src/styles/globals.css`. Los botones primarios usan texto oscuro sobre el turquesa para mantener contraste. Focus visible y `prefers-reduced-motion` se conservan.

## Marca y fotografía

- `public/logo.png` es el original de entrada y no se reemplaza.
- `public/logo-dark.png` y `public/logo-light.png` son variantes con transparencia procesadas desde los píxeles del original, conservando la geometría y el turquesa.
- `public/brandmark-dark.png` y `public/brandmark-light.png` son recortes del isotipo para navegación compacta.
- Las fotos personales se almacenan en bucket privado y se consultan mediante URL firmada con vencimiento.
- La imagen del catálogo sólo se usa si la relación coincide con el `VehicleModelYear` o `VehicleTrim` exacto y su licencia no es `UNKNOWN`; de otro modo se muestra una silueta.

## Iconografía

Google Material Symbols está disponible mediante `MaterialSymbol` para las vistas nuevas. Las páginas existentes conservan `lucide-react` mientras se normalizan gradualmente; no se añade una segunda dependencia de iconos.

## Componentes y navegación

Se reutilizan `Button`, `Card`, `Input`, `Select`, `Modal`, `Badge`, `PageHeader`, `VehiclePhoto`, `Navbar`, `Sidebar` y `MobileNav`. Los cambios conservan rutas ya publicadas. Los roles de demostración sólo se pueden alternar con modo demo explícito; no se muestran enlaces de pasaporte ni indicadores de notificación falsos.

## Accesibilidad y límites

- La selección de color siempre incluye un nombre accesible, no depende sólo del swatch.
- Las fotos tienen texto alternativo; el archivo acepta JPEG, PNG y WebP hasta 10 MB.
- Los enlaces locales de pasaporte se etiquetan como locales y no como compartibles entre dispositivos.
- Cobertura documental no representa salud mecánica ni completitud garantizada.
