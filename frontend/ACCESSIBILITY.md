# Accesibilidad ENGRAIN

## Implementado

- Panel global de preferencias, disponible en páginas públicas y privadas.
- Tema claro, oscuro y automático, persistido en `localStorage`.
- Tamaño de texto pequeño, normal, grande y extra grande.
- Alto contraste, modo de apoyo para daltonismo y reducción de movimiento.
- Enlace para saltar al contenido principal.
- Foco visible mediante `:focus-visible`.
- Controles del panel accesibles por teclado y con etiquetas.
- Áreas táctiles mínimas de 44 px en controles principales.
- `prefers-reduced-motion` respetado.
- QR con mensaje visible de error y alternativa manual.

## Criterios considerados

Se consideran WCAG 2.2 AA para foco visible, teclado, reflow, contraste, nombres accesibles, mensajes de estado, alternativas textuales y reducción de movimiento.

## Verificación ejecutada

- `npm run lint` en frontend: correcto.
- `npm --prefix frontend run test`: 2 archivos y 2 pruebas aprobadas.
- `npm --prefix frontend run build`: correcto; Vite mostró únicamente advertencia de chunk grande.
- Auditoría axe del panel de accesibilidad: 0 violaciones en jsdom.
- Suite frontend actual: 2 archivos, 3 pruebas aprobadas.
- Revisión estática de roles, formularios, rutas públicas y layouts.

## Pendiente de verificación manual

- NVDA y VoiceOver.
- Zoom al 200 % y 400 %.
- Pantallas 320, 375, 390, 768, 1024, 1366 y 1440 px.
- Protanopía, deuteranopía, tritanopía y acromatopsia.
- Pruebas automatizadas con axe-core/React Testing Library.
- Auditoría de todos los gráficos, tablas y modales existentes.

La aplicación no debe declararse conforme WCAG 2.2 AA hasta completar esas comprobaciones manuales y automatizadas.

La suite actual usa React Testing Library, axe-core y mocks de cámara para validar el panel de accesibilidad y el fallback del escáner QR. La auditoría axe de rutas completas requiere Playwright o un navegador disponible; esas rutas no se declaran auditadas.

## Rendimiento

Antes de diferir `html5-qrcode`, el bundle principal era aproximadamente `1.36 MB` minificado. Después de cargarlo dinámicamente, el bundle principal quedó en aproximadamente `1.02 MB` y la librería QR en un chunk separado de `375 KB` minificados.

La reducción no constituye una auditoría Lighthouse. Se añadió división inicial con `React.lazy` para los dashboards principales; todavía conviene dividir páginas secundarias y medir interacción real en navegador.

## Auditoría Playwright Fase 4

Se configuraron `@playwright/test`, `@axe-core/playwright` y Chromium. La suite audita landing, login, registro, pasaporte demo, entradas de dashboards, panel global y reflow en los anchos definidos.

Resultados observados:

- Landing: axe detectó y se corrigió el contraste del turquesa principal; verificación focalizada posterior aprobada.
- Login y registro: permanecen problemas de contraste en algunos textos secundarios según el tema oscuro.
- Pasaporte público: permanecen estados verdes pequeños con contraste insuficiente.
- Dashboards: permanecen algunos textos de estados y badges con contraste insuficiente, además de gráficos Recharts que requieren una leyenda textual completa.
- Panel de accesibilidad y prueba de overflow responsive: aprobados.

La auditoría completa no se considera aprobada todavía. Las rutas protegidas se abrieron en modo demo/estado disponible del frontend; no se desactivó la seguridad del backend ni se declaró una sesión real.
