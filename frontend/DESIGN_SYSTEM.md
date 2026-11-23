# ENGRAIN — Automotive Warm Beige Premium

Sistema visual vigente para la aplicación web. Manrope se usa en títulos e Inter en lectura e interfaces; Warm Beige es el tema predeterminado y el tema oscuro se conserva como alternativa accesible.

## Tokens

| Token | Valor | Uso |
| --- | --- | --- |
| Fondo | `#D8C8B3` | Superficie principal |
| Sidebar | `#202830` | Navegación |
| Tarjeta | `#F5EFE7` | Contenido principal |
| Elevada | `#E8DED0` | Inputs, menús y tarjetas elevadas |
| Interactiva | `#E8DED0` | Hover y controles |
| Turquesa | `#00B8A9` | Acción y estado activo |
| Turquesa hover | `#009A8D` | Estado hover |
| Texto principal | `#202830` | Contenido principal |
| Texto secundario | `#52606A` | Descripciones y etiquetas |
| Texto accesible sobre el fondo | `#45525B` | Texto normal sobre beige para cumplir AA |
| Borde | `#B8AA98` | Separación principal |
| Borde sutil | `#C8BBAA` | Separación de baja jerarquía |

Tokens semánticos centralizados en `tailwind.config.js` y `src/styles/globals.css`; cambiar a `dark` conserva la variante grafito. Los botones primarios usan texto oscuro sobre turquesa y las etiquetas usan una variante más oscura del acento para mantener contraste AA. Focus visible y `prefers-reduced-motion` se conservan.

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
