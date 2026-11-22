# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: accessibility.spec.ts >> workshop-dashboard has no serious axe violations
- Location: e2e\accessibility.spec.ts:11:3

# Error details

```
Error: [{"id":"aria-hidden-focus","impact":"serious","tags":["cat.name-role-value","wcag2a","wcag412","TTv5","TT6.a","EN-301-549","EN-9.4.1.2","RGAAv4","RGAA-10.8.1"],"description":"Ensure aria-hidden elements are not focusable nor contain focusable elements","help":"ARIA hidden element must not be focusable or contain focusable elements","helpUrl":"https://dequeuniversity.com/rules/axe/4.14/aria-hidden-focus?application=playwright","nodes":[{"any":[],"all":[{"id":"focusable-not-tabbable","data":null,"relatedNodes":[{"html":"<g class=\"recharts-layer recharts-pie\" tabindex=\"0\">","target":[".recharts-pie"]}],"impact":"serious","message":"Focusable content should have tabindex=\"-1\", be removed from the DOM, or not be hidden with aria-hidden"}],"none":[],"impact":"serious","html":"<svg aria-hidden=\"true\" cx=\"50%\" cy=\"50%\" class=\"recharts-surface\" width=\"262\" height=\"208\" viewBox=\"0 0 262 208\" style=\"width: 100%; height: 100%;\">","target":["svg[cx=\"50%\"]"],"failureSummary":"Fix all of the following:\n  Focusable content should have tabindex=\"-1\", be removed from the DOM, or not be hidden with aria-hidden"}]},{"id":"color-contrast","impact":"serious","tags":["cat.color","wcag2aa","wcag143","TTv5","TT13.c","EN-301-549","EN-9.1.4.3","ACT","RGAAv4","RGAA-3.2.1"],"description":"Ensure the contrast between foreground and background colors meets WCAG 2 AA minimum contrast ratio thresholds","help":"Elements must meet minimum color contrast ratio thresholds","helpUrl":"https://dequeuniversity.com/rules/axe/4.14/color-contrast?application=playwright","nodes":[{"any":[{"id":"color-contrast","data":{"fgColor":"#aab4c3","bgColor":"#ffffff","contrastRatio":2.09,"fontSize":"7.5pt (10px)","fontWeight":"normal","messageKey":null,"expectedContrastRatio":"4.5:1"},"relatedNodes":[{"html":"<header class=\"h-16 bg-white border-b border-secondary-800/60 sticky top-0 z-20 backdrop-blur-md px-4 sm:px-6 flex items-center justify-between\">","target":["header"]}],"impact":"serious","message":"Element has insufficient color contrast of 2.09 (foreground color: #aab4c3, background color: #ffffff, font size: 7.5pt (10px), font weight: normal). Expected contrast ratio of 4.5:1"}],"all":[],"none":[],"impact":"serious","html":"<span class=\"inline-flex items-center rounded-lg border tracking-wide uppercase font-mono select-none bg-transparent text-graphite-400 border-graphite-600 px-2 py-0.5 gap-1 font-medium text-[10px]\">API v1 Conectada</span>","target":[".sm\\:flex > .border-graphite-600.text-\\[10px\\].bg-transparent"],"failureSummary":"Fix any of the following:\n  Element has insufficient color contrast of 2.09 (foreground color: #aab4c3, background color: #ffffff, font size: 7.5pt (10px), font weight: normal). Expected contrast ratio of 4.5:1"},{"any":[{"id":"color-contrast","data":{"fgColor":"#007c72","bgColor":"#e6f2f1","contrastRatio":4.44,"fontSize":"9.0pt (12px)","fontWeight":"normal","messageKey":null,"expectedContrastRatio":"4.5:1"},"relatedNodes":[{"html":"<a class=\"inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-primary/10 border border-primary/30 text-primary hover:bg-primary hover:text-white transition-all shadow-sm\" title=\"Ver demo del Pasaporte Digital Público\" href=\"/passport/engrain-px78912\" target=\"_blank\">","target":[".bg-primary\\/10"]},{"html":"<header class=\"h-16 bg-white border-b border-secondary-800/60 sticky top-0 z-20 backdrop-blur-md px-4 sm:px-6 flex items-center justify-between\">","target":["header"]}],"impact":"serious","message":"Element has insufficient color contrast of 4.44 (foreground color: #007c72, background color: #e6f2f1, font size: 9.0pt (12px), font weight: normal). Expected contrast ratio of 4.5:1"}],"all":[],"none":[],"impact":"serious","html":"<span>Pasaporte Demo</span>","target":[".bg-primary\\/10 > span"],"failureSummary":"Fix any of the following:\n  Element has insufficient color contrast of 4.44 (foreground color: #007c72, background color: #e6f2f1, font size: 9.0pt (12px), font weight: normal). Expected contrast ratio of 4.5:1"},{"any":[{"id":"color-contrast","data":{"fgColor":"#007c72","bgColor":"#1b2025","contrastRatio":3.22,"fontSize":"9.0pt (12px)","fontWeight":"normal","messageKey":null,"expectedContrastRatio":"4.5:1"},"relatedNodes":[{"html":"<thead class=\"bg-secondary-800/60 border-b border-secondary-800/60 text-xs font-semibold uppercase text-primary tracking-wider\">","target":["thead"]},{"html":"<div class=\"rounded-2xl p-5 text-platinum bg-graphite-800/80 border border-graphite-600/50 shadow-automotive backdrop-blur-sm lg:col-span-2\">","target":[".lg\\:grid-cols-3.gap-6.grid-cols-1:nth-child(5) > .lg\\:col-span-2.border-graphite-600\\/50.rounded-2xl"]},{"html":"<div class=\"min-h-screen bg-carbon text-platinum flex\">","target":[".min-h-screen"]}],"impact":"serious","message":"Element has insufficient color contrast of 3.22 (foreground color: #007c72, background color: #1b2025, font size: 9.0pt (12px), font weight: normal). Expected contrast ratio of 4.5:1"}],"all":[],"none":[],"impact":"serious","html":"<th class=\"px-4 py-3.5 text-left font-semibold\">Orden / Vehículo</th>","target":["th:nth-child(1)"],"failureSummary":"Fix any of the following:\n  Element has insufficient color contrast of 3.22 (foreground color: #007c72, background color: #1b2025, font size: 9.0pt (12px), font weight: normal). Expected contrast ratio of 4.5:1"},{"any":[{"id":"color-contrast","data":{"fgColor":"#007c72","bgColor":"#1b2025","contrastRatio":3.22,"fontSize":"9.0pt (12px)","fontWeight":"normal","messageKey":null,"expectedContrastRatio":"4.5:1"},"relatedNodes":[{"html":"<thead class=\"bg-secondary-800/60 border-b border-secondary-800/60 text-xs font-semibold uppercase text-primary tracking-wider\">","target":["thead"]},{"html":"<div class=\"rounded-2xl p-5 text-platinum bg-graphite-800/80 border border-graphite-600/50 shadow-automotive backdrop-blur-sm lg:col-span-2\">","target":[".lg\\:grid-cols-3.gap-6.grid-cols-1:nth-child(5) > .lg\\:col-span-2.border-graphite-600\\/50.rounded-2xl"]},{"html":"<div class=\"min-h-screen bg-carbon text-platinum flex\">","target":[".min-h-screen"]}],"impact":"serious","message":"Element has insufficient color contrast of 3.22 (foreground color: #007c72, background color: #1b2025, font size: 9.0pt (12px), font weight: normal). Expected contrast ratio of 4.5:1"}],"all":[],"none":[],"impact":"serious","html":"<th class=\"px-4 py-3.5 text-left font-semibold\">Placa</th>","target":["th:nth-child(2)"],"failureSummary":"Fix any of the following:\n  Element has insufficient color contrast of 3.22 (foreground color: #007c72, background color: #1b2025, font size: 9.0pt (12px), font weight: normal). Expected contrast ratio of 4.5:1"},{"any":[{"id":"color-contrast","data":{"fgColor":"#007c72","bgColor":"#1b2025","contrastRatio":3.22,"fontSize":"9.0pt (12px)","fontWeight":"normal","messageKey":null,"expectedContrastRatio":"4.5:1"},"relatedNodes":[{"html":"<thead class=\"bg-secondary-800/60 border-b border-secondary-800/60 text-xs font-semibold uppercase text-primary tracking-wider\">","target":["thead"]},{"html":"<div class=\"rounded-2xl p-5 text-platinum bg-graphite-800/80 border border-graphite-600/50 shadow-automotive backdrop-blur-sm lg:col-span-2\">","target":[".lg\\:grid-cols-3.gap-6.grid-cols-1:nth-child(5) > .lg\\:col-span-2.border-graphite-600\\/50.rounded-2xl"]},{"html":"<div class=\"min-h-screen bg-carbon text-platinum flex\">","target":[".min-h-screen"]}],"impact":"serious","message":"Element has insufficient color contrast of 3.22 (foreground color: #007c72, background color: #1b2025, font size: 9.0pt (12px), font weight: normal). Expected contrast ratio of 4.5:1"}],"all":[],"none":[],"impact":"serious","html":"<th class=\"px-4 py-3.5 text-left font-semibold\">Mecánico</th>","target":["th:nth-child(3)"],"failureSummary":"Fix any of the following:\n  Element has insufficient color contrast of 3.22 (foreground color: #007c72, background color: #1b2025, font size: 9.0pt (12px), font weight: normal). Expected contrast ratio of 4.5:1"},{"any":[{"id":"color-contrast","data":{"fgColor":"#007c72","bgColor":"#1b2025","contrastRatio":3.22,"fontSize":"9.0pt (12px)","fontWeight":"normal","messageKey":null,"expectedContrastRatio":"4.5:1"},"relatedNodes":[{"html":"<thead class=\"bg-secondary-800/60 border-b border-secondary-800/60 text-xs font-semibold uppercase text-primary tracking-wider\">","target":["thead"]},{"html":"<div class=\"rounded-2xl p-5 text-platinum bg-graphite-800/80 border border-graphite-600/50 shadow-automotive backdrop-blur-sm lg:col-span-2\">","target":[".lg\\:grid-cols-3.gap-6.grid-cols-1:nth-child(5) > .lg\\:col-span-2.border-graphite-600\\/50.rounded-2xl"]},{"html":"<div class=\"min-h-screen bg-carbon text-platinum flex\">","target":[".min-h-screen"]}],"impact":"serious","message":"Element has insufficient color contrast of 3.22 (foreground color: #007c72, background color: #1b2025, font size: 9.0pt (12px), font weight: normal). Expected contrast ratio of 4.5:1"}],"all":[],"none":[],"impact":"serious","html":"<th class=\"px-4 py-3.5 text-left font-semibold\">Fecha</th>","target":["th:nth-child(4)"],"failureSummary":"Fix any of the following:\n  Element has insufficient color contrast of 3.22 (foreground color: #007c72, background color: #1b2025, font size: 9.0pt (12px), font weight: normal). Expected contrast ratio of 4.5:1"},{"any":[{"id":"color-contrast","data":{"fgColor":"#007c72","bgColor":"#1b2025","contrastRatio":3.22,"fontSize":"9.0pt (12px)","fontWeight":"normal","messageKey":null,"expectedContrastRatio":"4.5:1"},"relatedNodes":[{"html":"<thead class=\"bg-secondary-800/60 border-b border-secondary-800/60 text-xs font-semibold uppercase text-primary tracking-wider\">","target":["thead"]},{"html":"<div class=\"rounded-2xl p-5 text-platinum bg-graphite-800/80 border border-graphite-600/50 shadow-automotive backdrop-blur-sm lg:col-span-2\">","target":[".lg\\:grid-cols-3.gap-6.grid-cols-1:nth-child(5) > .lg\\:col-span-2.border-graphite-600\\/50.rounded-2xl"]},{"html":"<div class=\"min-h-screen bg-carbon text-platinum flex\">","target":[".min-h-screen"]}],"impact":"serious","message":"Element has insufficient color contrast of 3.22 (foreground color: #007c72, background color: #1b2025, font size: 9.0pt (12px), font weight: normal). Expected contrast ratio of 4.5:1"}],"all":[],"none":[],"impact":"serious","html":"<th class=\"px-4 py-3.5 text-left font-semibold\">Estado</th>","target":["th:nth-child(5)"],"failureSummary":"Fix any of the following:\n  Element has insufficient color contrast of 3.22 (foreground color: #007c72, background color: #1b2025, font size: 9.0pt (12px), font weight: normal). Expected contrast ratio of 4.5:1"},{"any":[{"id":"color-contrast","data":{"fgColor":"#007c72","bgColor":"#1b2025","contrastRatio":3.22,"fontSize":"9.0pt (12px)","fontWeight":"normal","messageKey":null,"expectedContrastRatio":"4.5:1"},"relatedNodes":[{"html":"<thead class=\"bg-secondary-800/60 border-b border-secondary-800/60 text-xs font-semibold uppercase text-primary tracking-wider\">","target":["thead"]},{"html":"<div class=\"rounded-2xl p-5 text-platinum bg-graphite-800/80 border border-graphite-600/50 shadow-automotive backdrop-blur-sm lg:col-span-2\">","target":[".lg\\:grid-cols-3.gap-6.grid-cols-1:nth-child(5) > .lg\\:col-span-2.border-graphite-600\\/50.rounded-2xl"]},{"html":"<div class=\"min-h-screen bg-carbon text-platinum flex\">","target":[".min-h-screen"]}],"impact":"serious","message":"Element has insufficient color contrast of 3.22 (foreground color: #007c72, background color: #1b2025, font size: 9.0pt (12px), font weight: normal). Expected contrast ratio of 4.5:1"}],"all":[],"none":[],"impact":"serious","html":"<th class=\"px-4 py-3.5 font-semibold text-right\">Acción</th>","target":[".text-right"],"failureSummary":"Fix any of the following:\n  Element has insufficient color contrast of 3.22 (foreground color: #007c72, background color: #1b2025, font size: 9.0pt (12px), font weight: normal). Expected contrast ratio of 4.5:1"}]}]

expect(received).toEqual(expected) // deep equality

- Expected  - 1
+ Received  + 4

- Array []
+ Array [
+   "aria-hidden-focus",
+   "color-contrast",
+ ]
```

# Page snapshot

```yaml
- generic [active] [ref=e1]:
  - generic [ref=e2]:
    - link "Saltar al contenido principal" [ref=e3] [cursor=pointer]:
      - /url: "#main-content"
    - generic [ref=e4]:
      - complementary [ref=e5]:
        - generic [ref=e6]:
          - link [ref=e7] [cursor=pointer]:
            - /url: /workshop
            - img "ENGRAIN" [ref=e8]
          - button "Colapsar menú" [ref=e9] [cursor=pointer]
        - generic [ref=e12]:
          - generic [ref=e13]: Módulo Taller
          - generic [ref=e14]: WORKSHOP
        - navigation [ref=e16]:
          - link "Visión General" [ref=e17] [cursor=pointer]:
            - /url: /workshop
          - link "Vehículos en Taller" [ref=e24] [cursor=pointer]:
            - /url: /workshop/vehicles
          - link "Órdenes de Trabajo 3 Activas" [ref=e31] [cursor=pointer]:
            - /url: /workshop/work-orders
            - generic [ref=e36]: Órdenes de Trabajo
            - generic [ref=e37]: 3 Activas
          - link "Mantenimientos" [ref=e38] [cursor=pointer]:
            - /url: /workshop/maintenance
          - link "Diagnósticos OBD2" [ref=e43] [cursor=pointer]:
            - /url: /workshop/diagnostics
          - link "Configuración Taller" [ref=e48] [cursor=pointer]:
            - /url: /workshop/settings
          - generic [ref=e58]:
            - paragraph [ref=e59]:
              - text: ENGRAIN AI
              - generic [ref=e60]: MVP
            - paragraph [ref=e61]: Asistente y diagnóstico OBD2
        - generic [ref=e63]:
          - generic [ref=e64]:
            - paragraph [ref=e65]: Taller Precisión
            - paragraph [ref=e66]: demo@engrain.io
          - button "Cerrar sesión" [ref=e67] [cursor=pointer]
      - generic [ref=e71]:
        - banner [ref=e72]:
          - generic [ref=e74]:
            - generic [ref=e75]: Plataforma Taller
            - generic [ref=e76]: /
            - generic [ref=e77]: API v1 Conectada
          - generic [ref=e78]:
            - button "Ir a Propietario" [ref=e79] [cursor=pointer]
            - link "Pasaporte Demo" [ref=e85] [cursor=pointer]:
              - /url: /passport/engrain-px78912
            - button "Notificaciones vehiculares" [ref=e91] [cursor=pointer]
            - button "E" [ref=e98] [cursor=pointer]
        - main [ref=e100]:
          - generic [ref=e101]:
            - generic [ref=e102]:
              - generic [ref=e106]:
                - strong [ref=e107]: "Taller Activo:"
                - text: Precision Motors & Diagnostics (RFC-PMD880120-K9). Datos sincronizados con contrato REST v1.
              - generic [ref=e108]: MODO DEMOSTRACIÓN TALLER
            - generic [ref=e110]:
              - generic [ref=e111]:
                - heading "Consola de Gestión del Taller" [level=1] [ref=e113]
                - paragraph [ref=e114]: Monitoreo en tiempo real de bahías de servicio, órdenes de trabajo, diagnósticos e historial vehicular.
              - generic [ref=e116]:
                - link [ref=e117] [cursor=pointer]:
                  - /url: /workshop/vehicles
                  - button "Recepción" [ref=e118]
                - link [ref=e125] [cursor=pointer]:
                  - /url: /workshop/work-orders
                  - button "Nueva Orden" [ref=e126]
            - generic [ref=e130]:
              - generic [ref=e131]:
                - generic [ref=e133]:
                  - paragraph [ref=e134]: Órdenes Activas en Bahía
                  - paragraph [ref=e135]: "0"
                - generic [ref=e139]:
                  - generic [ref=e140]: 3 en ejecución
                  - generic [ref=e144]: En diagnóstico e intervención
              - generic [ref=e145]:
                - generic [ref=e147]:
                  - paragraph [ref=e148]: Vehículos en Taller
                  - paragraph [ref=e149]: "0"
                - generic [ref=e155]: Registrados en expediente
              - generic [ref=e157]:
                - generic [ref=e159]:
                  - paragraph [ref=e160]: Presupuestos por Aprobar
                  - paragraph [ref=e161]: "0"
                - generic [ref=e165]:
                  - generic [ref=e166]: Atención requerida
                  - generic [ref=e170]: Esperando confirmación
              - generic [ref=e171]:
                - generic [ref=e173]:
                  - paragraph [ref=e174]: Servicios Finalizados
                  - paragraph [ref=e175]: "0"
                - generic [ref=e180]:
                  - generic [ref=e181]: 100% sellados
                  - generic [ref=e185]: Incorporados al pasaporte
            - generic [ref=e186]:
              - generic [ref=e187]:
                - generic [ref=e188]:
                  - generic [ref=e189]:
                    - heading "Servicios Atendidos por Semana" [level=3] [ref=e190]
                    - paragraph [ref=e191]: Volumen acumulado de mantenimientos preventivos vs intervenciones correctivas
                  - generic [ref=e192]: SEMANA 47
                - generic [ref=e196]:
                  - img [ref=e197]:
                    - generic [ref=e201]:
                      - generic [ref=e202]: Lun
                      - generic [ref=e204]: Mar
                      - generic [ref=e206]: Mié
                      - generic [ref=e208]: Jue
                      - generic [ref=e210]: Vie
                      - generic [ref=e212]: Sáb
                    - generic [ref=e215]:
                      - generic [ref=e216]: "0"
                      - generic [ref=e218]: "2"
                      - generic [ref=e220]: "4"
                      - generic [ref=e222]: "6"
                      - generic [ref=e224]: "8"
                  - list [ref=e239]:
                    - listitem [ref=e240]: Preventivos
                    - listitem [ref=e243]: Correctivos
              - generic [ref=e246]:
                - heading "Distribución de Órdenes" [level=3] [ref=e248]
                - generic [ref=e267]:
                  - generic [ref=e268]:
                    - generic [ref=e270]: "En Curso:"
                    - generic [ref=e271]: "1"
                  - generic [ref=e272]:
                    - generic [ref=e274]: "Programadas:"
                    - generic [ref=e275]: "1"
                  - generic [ref=e276]:
                    - generic [ref=e278]: "Completadas:"
                    - generic [ref=e279]: "1"
                  - generic [ref=e280]:
                    - generic [ref=e282]: "Borrador / Prep:"
                    - generic [ref=e283]: "1"
            - generic [ref=e284]:
              - generic [ref=e285]:
                - generic [ref=e286]:
                  - generic [ref=e287]:
                    - heading "Órdenes de Trabajo Recientes" [level=3] [ref=e288]
                    - paragraph [ref=e289]: Seguimiento de intervenciones mecánicas y asignación
                  - link [ref=e290] [cursor=pointer]:
                    - /url: /workshop/work-orders
                    - button "Ver todas (0)" [ref=e291]
                - table [ref=e298]:
                  - rowgroup [ref=e299]:
                    - row [ref=e300]:
                      - columnheader "Orden / Vehículo" [ref=e301]
                      - columnheader "Placa" [ref=e302]
                      - columnheader "Mecánico" [ref=e303]
                      - columnheader "Fecha" [ref=e304]
                      - columnheader "Estado" [ref=e305]
                      - columnheader "Acción" [ref=e306]
                  - rowgroup
              - generic [ref=e307]:
                - generic [ref=e308]:
                  - generic [ref=e309]:
                    - heading "Alerta Telemática IA" [level=3] [ref=e313]
                    - generic [ref=e314]: OBD2 CONNECT
                  - generic [ref=e315]:
                    - paragraph [ref=e316]:
                      - text: Vehículo
                      - strong [ref=e317]: Mazda CX-5 (NXY-4821)
                      - text: reportó sensor de oxígeno banco 1 fuera de rango estequiométrico tras último escaneo.
                    - generic [ref=e318]: DTC P0420 — Eficiencia catalítica
                    - link [ref=e319] [cursor=pointer]:
                      - /url: /workshop/diagnostics
                      - button "Inspeccionar Diagnóstico OBD2" [ref=e320]
                - generic [ref=e322]:
                  - generic [ref=e323]:
                    - heading "Servicios Programados" [level=3] [ref=e327]
                    - generic [ref=e328]: PRÓXIMOS 7 DÍAS
                  - generic [ref=e329]:
                    - generic [ref=e330]:
                      - generic [ref=e331]:
                        - generic [ref=e332]: Audi A4 S-Line
                        - generic [ref=e333]: 21 NOV
                      - paragraph [ref=e334]: Diagnóstico por testigo EPC intermitente (52,100 km)
                    - generic [ref=e335]:
                      - generic [ref=e336]:
                        - generic [ref=e337]: VW Jetta GLI
                        - generic [ref=e338]: 25 NOV
                      - paragraph [ref=e339]: Servicio preventivo 30,000 km y fluidos
    - button "Abrir opciones de accesibilidad" [ref=e341] [cursor=pointer]
  - generic [aria-hidden] [ref=e348]: "0"
```

# Test source

```ts
  1  | import { test, expect } from '@playwright/test';
  2  | import AxeBuilder from '@axe-core/playwright';
  3  | 
  4  | const routes = [
  5  |   ['landing', '/'], ['login', '/login'], ['register', '/register'],
  6  |   ['passport-demo', '/passport/engrain-px78912'], ['owner-dashboard', '/owner'],
  7  |   ['workshop-dashboard', '/workshop'],
  8  | ] as const;
  9  | 
  10 | for (const [name, path] of routes) {
  11 |   test(`${name} has no serious axe violations`, async ({ page }) => {
  12 |     await page.goto(path, { waitUntil: 'networkidle' });
  13 |     const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze();
  14 |     const serious = results.violations.filter((violation) => ['serious', 'critical'].includes(violation.impact ?? ''));
> 15 |     expect(serious.map((violation) => violation.id), JSON.stringify(serious)).toEqual([]);
     |                                                                               ^ Error: [{"id":"aria-hidden-focus","impact":"serious","tags":["cat.name-role-value","wcag2a","wcag412","TTv5","TT6.a","EN-301-549","EN-9.4.1.2","RGAAv4","RGAA-10.8.1"],"description":"Ensure aria-hidden elements are not focusable nor contain focusable elements","help":"ARIA hidden element must not be focusable or contain focusable elements","helpUrl":"https://dequeuniversity.com/rules/axe/4.14/aria-hidden-focus?application=playwright","nodes":[{"any":[],"all":[{"id":"focusable-not-tabbable","data":null,"relatedNodes":[{"html":"<g class=\"recharts-layer recharts-pie\" tabindex=\"0\">","target":[".recharts-pie"]}],"impact":"serious","message":"Focusable content should have tabindex=\"-1\", be removed from the DOM, or not be hidden with aria-hidden"}],"none":[],"impact":"serious","html":"<svg aria-hidden=\"true\" cx=\"50%\" cy=\"50%\" class=\"recharts-surface\" width=\"262\" height=\"208\" viewBox=\"0 0 262 208\" style=\"width: 100%; height: 100%;\">","target":["svg[cx=\"50%\"]"],"failureSummary":"Fix all of the following:\n  Focusable content should have tabindex=\"-1\", be removed from the DOM, or not be hidden with aria-hidden"}]},{"id":"color-contrast","impact":"serious","tags":["cat.color","wcag2aa","wcag143","TTv5","TT13.c","EN-301-549","EN-9.1.4.3","ACT","RGAAv4","RGAA-3.2.1"],"description":"Ensure the contrast between foreground and background colors meets WCAG 2 AA minimum contrast ratio thresholds","help":"Elements must meet minimum color contrast ratio thresholds","helpUrl":"https://dequeuniversity.com/rules/axe/4.14/color-contrast?application=playwright","nodes":[{"any":[{"id":"color-contrast","data":{"fgColor":"#aab4c3","bgColor":"#ffffff","contrastRatio":2.09,"fontSize":"7.5pt (10px)","fontWeight":"normal","messageKey":null,"expectedContrastRatio":"4.5:1"},"relatedNodes":[{"html":"<header class=\"h-16 bg-white border-b border-secondary-800/60 sticky top-0 z-20 backdrop-blur-md px-4 sm:px-6 flex items-center justify-between\">","target":["header"]}],"impact":"serious","message":"Element has insufficient color contrast of 2.09 (foreground color: #aab4c3, background color: #ffffff, font size: 7.5pt (10px), font weight: normal). Expected contrast ratio of 4.5:1"}],"all":[],"none":[],"impact":"serious","html":"<span class=\"inline-flex items-center rounded-lg border tracking-wide uppercase font-mono select-none bg-transparent text-graphite-400 border-graphite-600 px-2 py-0.5 gap-1 font-medium text-[10px]\">API v1 Conectada</span>","target":[".sm\\:flex > .border-graphite-600.text-\\[10px\\].bg-transparent"],"failureSummary":"Fix any of the following:\n  Element has insufficient color contrast of 2.09 (foreground color: #aab4c3, background color: #ffffff, font size: 7.5pt (10px), font weight: normal). Expected contrast ratio of 4.5:1"},{"any":[{"id":"color-contrast","data":{"fgColor":"#007c72","bgColor":"#e6f2f1","contrastRatio":4.44,"fontSize":"9.0pt (12px)","fontWeight":"normal","messageKey":null,"expectedContrastRatio":"4.5:1"},"relatedNodes":[{"html":"<a class=\"inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-primary/10 border border-primary/30 text-primary hover:bg-primary hover:text-white transition-all shadow-sm\" title=\"Ver demo del Pasaporte Digital Público\" href=\"/passport/engrain-px78912\" target=\"_blank\">","target":[".bg-primary\\/10"]},{"html":"<header class=\"h-16 bg-white border-b border-secondary-800/60 sticky top-0 z-20 backdrop-blur-md px-4 sm:px-6 flex items-center justify-between\">","target":["header"]}],"impact":"serious","message":"Element has insufficient color contrast of 4.44 (foreground color: #007c72, background color: #e6f2f1, font size: 9.0pt (12px), font weight: normal). Expected contrast ratio of 4.5:1"}],"all":[],"none":[],"impact":"serious","html":"<span>Pasaporte Demo</span>","target":[".bg-primary\\/10 > span"],"failureSummary":"Fix any of the following:\n  Element has insufficient color contrast of 4.44 (foreground color: #007c72, background color: #e6f2f1, font size: 9.0pt (12px), font weight: normal). Expected contrast ratio of 4.5:1"},{"any":[{"id":"color-contrast","data":{"fgColor":"#007c72","bgColor":"#1b2025","contrastRatio":3.22,"fontSize":"9.0pt (12px)","fontWeight":"normal","messageKey":null,"expectedContrastRatio":"4.5:1"},"relatedNodes":[{"html":"<thead class=\"bg-secondary-800/60 border-b border-secondary-800/60 text-xs font-semibold uppercase text-primary tracking-wider\">","target":["thead"]},{"html":"<div class=\"rounded-2xl p-5 text-platinum bg-graphite-800/80 border border-graphite-600/50 shadow-automotive backdrop-blur-sm lg:col-span-2\">","target":[".lg\\:grid-cols-3.gap-6.grid-cols-1:nth-child(5) > .lg\\:col-span-2.border-graphite-600\\/50.rounded-2xl"]},{"html":"<div class=\"min-h-screen bg-carbon text-platinum flex\">","target":[".min-h-screen"]}],"impact":"serious","message":"Element has insufficient color contrast of 3.22 (foreground color: #007c72, background color: #1b2025, font size: 9.0pt (12px), font weight: normal). Expected contrast ratio of 4.5:1"}],"all":[],"none":[],"impact":"serious","html":"<th class=\"px-4 py-3.5 text-left font-semibold\">Orden / Vehículo</th>","target":["th:nth-child(1)"],"failureSummary":"Fix any of the following:\n  Element has insufficient color contrast of 3.22 (foreground color: #007c72, background color: #1b2025, font size: 9.0pt (12px), font weight: normal). Expected contrast ratio of 4.5:1"},{"any":[{"id":"color-contrast","data":{"fgColor":"#007c72","bgColor":"#1b2025","contrastRatio":3.22,"fontSize":"9.0pt (12px)","fontWeight":"normal","messageKey":null,"expectedContrastRatio":"4.5:1"},"relatedNodes":[{"html":"<thead class=\"bg-secondary-800/60 border-b border-secondary-800/60 text-xs font-semibold uppercase text-primary tracking-wider\">","target":["thead"]},{"html":"<div class=\"rounded-2xl p-5 text-platinum bg-graphite-800/80 border border-graphite-600/50 shadow-automotive backdrop-blur-sm lg:col-span-2\">","target":[".lg\\:grid-cols-3.gap-6.grid-cols-1:nth-child(5) > .lg\\:col-span-2.border-graphite-600\\/50.rounded-2xl"]},{"html":"<div class=\"min-h-screen bg-carbon text-platinum flex\">","target":[".min-h-screen"]}],"impact":"serious","message":"Element has insufficient color contrast of 3.22 (foreground color: #007c72, background color: #1b2025, font size: 9.0pt (12px), font weight: normal). Expected contrast ratio of 4.5:1"}],"all":[],"none":[],"impact":"serious","html":"<th class=\"px-4 py-3.5 text-left font-semibold\">Placa</th>","target":["th:nth-child(2)"],"failureSummary":"Fix any of the following:\n  Element has insufficient color contrast of 3.22 (foreground color: #007c72, background color: #1b2025, font size: 9.0pt (12px), font weight: normal). Expected contrast ratio of 4.5:1"},{"any":[{"id":"color-contrast","data":{"fgColor":"#007c72","bgColor":"#1b2025","contrastRatio":3.22,"fontSize":"9.0pt (12px)","fontWeight":"normal","messageKey":null,"expectedContrastRatio":"4.5:1"},"relatedNodes":[{"html":"<thead class=\"bg-secondary-800/60 border-b border-secondary-800/60 text-xs font-semibold uppercase text-primary tracking-wider\">","target":["thead"]},{"html":"<div class=\"rounded-2xl p-5 text-platinum bg-graphite-800/80 border border-graphite-600/50 shadow-automotive backdrop-blur-sm lg:col-span-2\">","target":[".lg\\:grid-cols-3.gap-6.grid-cols-1:nth-child(5) > .lg\\:col-span-2.border-graphite-600\\/50.rounded-2xl"]},{"html":"<div class=\"min-h-screen bg-carbon text-platinum flex\">","target":[".min-h-screen"]}],"impact":"serious","message":"Element has insufficient color contrast of 3.22 (foreground color: #007c72, background color: #1b2025, font size: 9.0pt (12px), font weight: normal). Expected contrast ratio of 4.5:1"}],"all":[],"none":[],"impact":"serious","html":"<th class=\"px-4 py-3.5 text-left font-semibold\">Mecánico</th>","target":["th:nth-child(3)"],"failureSummary":"Fix any of the following:\n  Element has insufficient color contrast of 3.22 (foreground color: #007c72, background color: #1b2025, font size: 9.0pt (12px), font weight: normal). Expected contrast ratio of 4.5:1"},{"any":[{"id":"color-contrast","data":{"fgColor":"#007c72","bgColor":"#1b2025","contrastRatio":3.22,"fontSize":"9.0pt (12px)","fontWeight":"normal","messageKey":null,"expectedContrastRatio":"4.5:1"},"relatedNodes":[{"html":"<thead class=\"bg-secondary-800/60 border-b border-secondary-800/60 text-xs font-semibold uppercase text-primary tracking-wider\">","target":["thead"]},{"html":"<div class=\"rounded-2xl p-5 text-platinum bg-graphite-800/80 border border-graphite-600/50 shadow-automotive backdrop-blur-sm lg:col-span-2\">","target":[".lg\\:grid-cols-3.gap-6.grid-cols-1:nth-child(5) > .lg\\:col-span-2.border-graphite-600\\/50.rounded-2xl"]},{"html":"<div class=\"min-h-screen bg-carbon text-platinum flex\">","target":[".min-h-screen"]}],"impact":"serious","message":"Element has insufficient color contrast of 3.22 (foreground color: #007c72, background color: #1b2025, font size: 9.0pt (12px), font weight: normal). Expected contrast ratio of 4.5:1"}],"all":[],"none":[],"impact":"serious","html":"<th class=\"px-4 py-3.5 text-left font-semibold\">Fecha</th>","target":["th:nth-child(4)"],"failureSummary":"Fix any of the following:\n  Element has insufficient color contrast of 3.22 (foreground color: #007c72, background color: #1b2025, font size: 9.0pt (12px), font weight: normal). Expected contrast ratio of 4.5:1"},{"any":[{"id":"color-contrast","data":{"fgColor":"#007c72","bgColor":"#1b2025","contrastRatio":3.22,"fontSize":"9.0pt (12px)","fontWeight":"normal","messageKey":null,"expectedContrastRatio":"4.5:1"},"relatedNodes":[{"html":"<thead class=\"bg-secondary-800/60 border-b border-secondary-800/60 text-xs font-semibold uppercase text-primary tracking-wider\">","target":["thead"]},{"html":"<div class=\"rounded-2xl p-5 text-platinum bg-graphite-800/80 border border-graphite-600/50 shadow-automotive backdrop-blur-sm lg:col-span-2\">","target":[".lg\\:grid-cols-3.gap-6.grid-cols-1:nth-child(5) > .lg\\:col-span-2.border-graphite-600\\/50.rounded-2xl"]},{"html":"<div class=\"min-h-screen bg-carbon text-platinum flex\">","target":[".min-h-screen"]}],"impact":"serious","message":"Element has insufficient color contrast of 3.22 (foreground color: #007c72, background color: #1b2025, font size: 9.0pt (12px), font weight: normal). Expected contrast ratio of 4.5:1"}],"all":[],"none":[],"impact":"serious","html":"<th class=\"px-4 py-3.5 text-left font-semibold\">Estado</th>","target":["th:nth-child(5)"],"failureSummary":"Fix any of the following:\n  Element has insufficient color contrast of 3.22 (foreground color: #007c72, background color: #1b2025, font size: 9.0pt (12px), font weight: normal). Expected contrast ratio of 4.5:1"},{"any":[{"id":"color-contrast","data":{"fgColor":"#007c72","bgColor":"#1b2025","contrastRatio":3.22,"fontSize":"9.0pt (12px)","fontWeight":"normal","messageKey":null,"expectedContrastRatio":"4.5:1"},"relatedNodes":[{"html":"<thead class=\"bg-secondary-800/60 border-b border-secondary-800/60 text-xs font-semibold uppercase text-primary tracking-wider\">","target":["thead"]},{"html":"<div class=\"rounded-2xl p-5 text-platinum bg-graphite-800/80 border border-graphite-600/50 shadow-automotive backdrop-blur-sm lg:col-span-2\">","target":[".lg\\:grid-cols-3.gap-6.grid-cols-1:nth-child(5) > .lg\\:col-span-2.border-graphite-600\\/50.rounded-2xl"]},{"html":"<div class=\"min-h-screen bg-carbon text-platinum flex\">","target":[".min-h-screen"]}],"impact":"serious","message":"Element has insufficient color contrast of 3.22 (foreground color: #007c72, background color: #1b2025, font size: 9.0pt (12px), font weight: normal). Expected contrast ratio of 4.5:1"}],"all":[],"none":[],"impact":"serious","html":"<th class=\"px-4 py-3.5 font-semibold text-right\">Acción</th>","target":[".text-right"],"failureSummary":"Fix any of the following:\n  Element has insufficient color contrast of 3.22 (foreground color: #007c72, background color: #1b2025, font size: 9.0pt (12px), font weight: normal). Expected contrast ratio of 4.5:1"}]}]
  16 |   });
  17 | }
  18 | 
  19 | test('accessibility panel is keyboard reachable and persists settings', async ({ page }) => {
  20 |   await page.goto('/');
  21 |   const trigger = page.getByRole('button', { name: /abrir opciones de accesibilidad/i });
  22 |   await trigger.focus();
  23 |   await expect(trigger).toBeFocused();
  24 |   await page.keyboard.press('Enter');
  25 |   await expect(page.getByRole('heading', { name: 'Accesibilidad' })).toBeVisible();
  26 |   await page.getByRole('combobox', { name: 'Tema' }).selectOption('dark');
  27 |   await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  28 | });
  29 | 
  30 | test('landing supports narrow viewport without horizontal overflow', async ({ page }) => {
  31 |   for (const width of [320, 375, 390, 768, 1024, 1366, 1440]) {
  32 |     await page.setViewportSize({ width, height: 800 });
  33 |     await page.goto('/');
  34 |     expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBeTruthy();
  35 |   }
  36 | });
  37 | 
```