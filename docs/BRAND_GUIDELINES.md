# ENGRAIN — resumen de identidad visual

Este documento consolida únicamente las decisiones de marca disponibles en el repositorio y las instrucciones vigentes del proyecto. **No sustituye el libro de marca oficial completo**: ese archivo no está disponible aquí y sus especificaciones académicas requieren verificación externa.

## Identidad y logotipo

- El original es [`frontend/public/logo.png`](../frontend/public/logo.png); debe conservarse sin redibujar ni reemplazar.
- `logo-light.png`, `logo-dark.png`, `brandmark-light.png` y `brandmark-dark.png` son variantes para fondos y tamaños compactos. En la interfaz React se utiliza `BrandLogo` para elegir una variante legible.
- Conservar proporciones, no deformar el wordmark, no recolorear el original y no simular transparencia con filtros de mezcla. El área de protección, retícula y tamaño mínimo oficiales no están documentados en esta copia y no deben inventarse.

## Paleta Oliva Sofisticado

Valores de identidad aprobados para el proyecto. RGB es la conversión directa de los componentes HEX; CMYK oficial no está disponible en los archivos auditados.

| Uso | HEX | RGB |
| --- | --- | --- |
| Oliva | `#6E7C58` | `110, 124, 88` |
| Oliva oscuro | `#566246` | `86, 98, 70` |
| Oliva suave | `#87956F` | `135, 149, 111` |
| Marfil | `#F5F3EE` | `245, 243, 238` |
| Turquesa, acento secundario | `#00B8A9` | `0, 184, 169` |
| Grafito | `#202830` | `32, 40, 48` |
| Blanco | `#FFFFFF` | `255, 255, 255` |

Para material impreso se debe obtener el perfil y los valores CMYK del libro de marca o de su responsable. Una conversión automática no se considera especificación aprobada.

## Tipografía, iconografía y fotografía

- La documentación del frontend identifica **Manrope** para encabezados e identidad y **Inter** para interfaz y texto. Confirmar contra el libro oficial antes de producir piezas institucionales.
- El código usa Lucide React en componentes existentes y Material Symbols en componentes nuevos; la iconografía no debe sustituir ni alterar el logotipo.
- Las fotos de vehículos particulares son privadas y requieren autorización. Las imágenes de catálogo sólo se muestran con licencia identificada y coincidencia exacta de año/versión; de lo contrario se usa una silueta. Las imágenes de marketing no son evidencia de una función operativa.

## Estado de aplicación en software

La guía del frontend [`frontend/DESIGN_SYSTEM.md`](../frontend/DESIGN_SYSTEM.md) aún declara como tema principal un esquema grafito oscuro con turquesa. Esto no coincide plenamente con la identidad Oliva Sofisticado definida para el proyecto. Se registra como discrepancia documental/visual pendiente de una revisión de frontend autorizada; este PR no cambia pantallas ni tokens de la aplicación.

## Especificaciones no verificadas

No se encontró el libro de marca completo ni evidencia de misión, valores, aplicaciones institucionales, retícula oficial, área de protección, tamaños mínimos, códigos CMYK aprobados o catálogo normativo de usos incorrectos. Solicitar el documento externo antes de certificar esos puntos o preparar originales de imprenta.
