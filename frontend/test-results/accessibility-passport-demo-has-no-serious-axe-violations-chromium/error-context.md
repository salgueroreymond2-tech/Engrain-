# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: accessibility.spec.ts >> passport-demo has no serious axe violations
- Location: e2e\accessibility.spec.ts:11:3

# Error details

```
Error: [{"id":"color-contrast","impact":"serious","tags":["cat.color","wcag2aa","wcag143","TTv5","TT13.c","EN-301-549","EN-9.1.4.3","ACT","RGAAv4","RGAA-3.2.1"],"description":"Ensure the contrast between foreground and background colors meets WCAG 2 AA minimum contrast ratio thresholds","help":"Elements must meet minimum color contrast ratio thresholds","helpUrl":"https://dequeuniversity.com/rules/axe/4.14/color-contrast?application=playwright","nodes":[{"any":[{"id":"color-contrast","data":{"fgColor":"#16a34a","bgColor":"#1a352b","contrastRatio":4.01,"fontSize":"7.5pt (10px)","fontWeight":"normal","messageKey":null,"expectedContrastRatio":"4.5:1"},"relatedNodes":[{"html":"<span class=\"inline-flex items-center rounded-lg border tracking-wide uppercase font-mono select-none bg-trust-500/15 text-trust border-trust-500/30 px-2 gap-1 font-medium text-[10px] py-0\">CERTIFICADO</span>","target":[".bg-graphite-800\\/60.hover\\:border-graphite-500.transition-colors:nth-child(1) > .items-start.gap-3.flex > .space-y-0\\.5 > .gap-2.items-center.flex > .py-0.bg-trust-500\\/15.border-trust-500\\/30"]},{"html":"<div class=\"p-4 rounded-xl bg-graphite-800/60 border border-graphite-700/60 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:border-graphite-500 transition-colors\">","target":[".bg-graphite-800\\/60.hover\\:border-graphite-500.transition-colors:nth-child(1)"]},{"html":"<div class=\"min-h-screen bg-carbon text-platinum flex flex-col\">","target":[".min-h-screen"]}],"impact":"serious","message":"Element has insufficient color contrast of 4.01 (foreground color: #16a34a, background color: #1a352b, font size: 7.5pt (10px), font weight: normal). Expected contrast ratio of 4.5:1"}],"all":[],"none":[],"impact":"serious","html":"<span class=\"inline-flex items-center rounded-lg border tracking-wide uppercase font-mono select-none bg-trust-500/15 text-trust border-trust-500/30 px-2 gap-1 font-medium text-[10px] py-0\">CERTIFICADO</span>","target":[".bg-graphite-800\\/60.hover\\:border-graphite-500.transition-colors:nth-child(1) > .items-start.gap-3.flex > .space-y-0\\.5 > .gap-2.items-center.flex > .py-0.bg-trust-500\\/15.border-trust-500\\/30"],"failureSummary":"Fix any of the following:\n  Element has insufficient color contrast of 4.01 (foreground color: #16a34a, background color: #1a352b, font size: 7.5pt (10px), font weight: normal). Expected contrast ratio of 4.5:1"},{"any":[{"id":"color-contrast","data":{"fgColor":"#16a34a","bgColor":"#1a352b","contrastRatio":4.01,"fontSize":"7.5pt (10px)","fontWeight":"normal","messageKey":null,"expectedContrastRatio":"4.5:1"},"relatedNodes":[{"html":"<span class=\"inline-flex items-center rounded-lg border tracking-wide uppercase font-mono select-none bg-trust-500/15 text-trust border-trust-500/30 px-2 gap-1 font-medium text-[10px] py-0\">CERTIFICADO</span>","target":[".bg-graphite-800\\/60.hover\\:border-graphite-500.transition-colors:nth-child(2) > .items-start.gap-3.flex > .space-y-0\\.5 > .gap-2.items-center.flex > .py-0.bg-trust-500\\/15.border-trust-500\\/30"]},{"html":"<div class=\"p-4 rounded-xl bg-graphite-800/60 border border-graphite-700/60 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:border-graphite-500 transition-colors\">","target":[".bg-graphite-800\\/60.hover\\:border-graphite-500.transition-colors:nth-child(2)"]},{"html":"<div class=\"min-h-screen bg-carbon text-platinum flex flex-col\">","target":[".min-h-screen"]}],"impact":"serious","message":"Element has insufficient color contrast of 4.01 (foreground color: #16a34a, background color: #1a352b, font size: 7.5pt (10px), font weight: normal). Expected contrast ratio of 4.5:1"}],"all":[],"none":[],"impact":"serious","html":"<span class=\"inline-flex items-center rounded-lg border tracking-wide uppercase font-mono select-none bg-trust-500/15 text-trust border-trust-500/30 px-2 gap-1 font-medium text-[10px] py-0\">CERTIFICADO</span>","target":[".bg-graphite-800\\/60.hover\\:border-graphite-500.transition-colors:nth-child(2) > .items-start.gap-3.flex > .space-y-0\\.5 > .gap-2.items-center.flex > .py-0.bg-trust-500\\/15.border-trust-500\\/30"],"failureSummary":"Fix any of the following:\n  Element has insufficient color contrast of 4.01 (foreground color: #16a34a, background color: #1a352b, font size: 7.5pt (10px), font weight: normal). Expected contrast ratio of 4.5:1"},{"any":[{"id":"color-contrast","data":{"fgColor":"#16a34a","bgColor":"#1a352b","contrastRatio":4.01,"fontSize":"7.5pt (10px)","fontWeight":"normal","messageKey":null,"expectedContrastRatio":"4.5:1"},"relatedNodes":[{"html":"<span class=\"inline-flex items-center rounded-lg border tracking-wide uppercase font-mono select-none bg-trust-500/15 text-trust border-trust-500/30 px-2 gap-1 font-medium text-[10px] py-0\">CERTIFICADO</span>","target":[".bg-graphite-800\\/60.hover\\:border-graphite-500.transition-colors:nth-child(3) > .items-start.gap-3.flex > .space-y-0\\.5 > .gap-2.items-center.flex > .py-0.bg-trust-500\\/15.border-trust-500\\/30"]},{"html":"<div class=\"p-4 rounded-xl bg-graphite-800/60 border border-graphite-700/60 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:border-graphite-500 transition-colors\">","target":[".bg-graphite-800\\/60.hover\\:border-graphite-500.transition-colors:nth-child(3)"]},{"html":"<div class=\"min-h-screen bg-carbon text-platinum flex flex-col\">","target":[".min-h-screen"]}],"impact":"serious","message":"Element has insufficient color contrast of 4.01 (foreground color: #16a34a, background color: #1a352b, font size: 7.5pt (10px), font weight: normal). Expected contrast ratio of 4.5:1"}],"all":[],"none":[],"impact":"serious","html":"<span class=\"inline-flex items-center rounded-lg border tracking-wide uppercase font-mono select-none bg-trust-500/15 text-trust border-trust-500/30 px-2 gap-1 font-medium text-[10px] py-0\">CERTIFICADO</span>","target":[".bg-graphite-800\\/60.hover\\:border-graphite-500.transition-colors:nth-child(3) > .items-start.gap-3.flex > .space-y-0\\.5 > .gap-2.items-center.flex > .py-0.bg-trust-500\\/15.border-trust-500\\/30"],"failureSummary":"Fix any of the following:\n  Element has insufficient color contrast of 4.01 (foreground color: #16a34a, background color: #1a352b, font size: 7.5pt (10px), font weight: normal). Expected contrast ratio of 4.5:1"},{"any":[{"id":"color-contrast","data":{"fgColor":"#16a34a","bgColor":"#1a352b","contrastRatio":4.01,"fontSize":"7.5pt (10px)","fontWeight":"normal","messageKey":null,"expectedContrastRatio":"4.5:1"},"relatedNodes":[{"html":"<span class=\"inline-flex items-center rounded-lg border tracking-wide uppercase font-mono select-none bg-trust-500/15 text-trust border-trust-500/30 px-2 gap-1 font-medium text-[10px] py-0\">CERTIFICADO</span>","target":[".bg-graphite-800\\/60.hover\\:border-graphite-500.transition-colors:nth-child(4) > .items-start.gap-3.flex > .space-y-0\\.5 > .gap-2.items-center.flex > .py-0.bg-trust-500\\/15.border-trust-500\\/30"]},{"html":"<div class=\"p-4 rounded-xl bg-graphite-800/60 border border-graphite-700/60 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:border-graphite-500 transition-colors\">","target":[".bg-graphite-800\\/60.hover\\:border-graphite-500.transition-colors:nth-child(4)"]},{"html":"<div class=\"min-h-screen bg-carbon text-platinum flex flex-col\">","target":[".min-h-screen"]}],"impact":"serious","message":"Element has insufficient color contrast of 4.01 (foreground color: #16a34a, background color: #1a352b, font size: 7.5pt (10px), font weight: normal). Expected contrast ratio of 4.5:1"}],"all":[],"none":[],"impact":"serious","html":"<span class=\"inline-flex items-center rounded-lg border tracking-wide uppercase font-mono select-none bg-trust-500/15 text-trust border-trust-500/30 px-2 gap-1 font-medium text-[10px] py-0\">CERTIFICADO</span>","target":[".bg-graphite-800\\/60.hover\\:border-graphite-500.transition-colors:nth-child(4) > .items-start.gap-3.flex > .space-y-0\\.5 > .gap-2.items-center.flex > .py-0.bg-trust-500\\/15.border-trust-500\\/30"],"failureSummary":"Fix any of the following:\n  Element has insufficient color contrast of 4.01 (foreground color: #16a34a, background color: #1a352b, font size: 7.5pt (10px), font weight: normal). Expected contrast ratio of 4.5:1"}]}]

expect(received).toEqual(expected) // deep equality

- Expected  - 1
+ Received  + 3

- Array []
+ Array [
+   "color-contrast",
+ ]
```

# Page snapshot

```yaml
- generic [ref=e2]:
  - link "Saltar al contenido principal" [ref=e3] [cursor=pointer]:
    - /url: "#main-content"
  - generic [ref=e4]:
    - banner [ref=e5]:
      - link [ref=e6] [cursor=pointer]:
        - /url: /
        - img "ENGRAIN" [ref=e7]
      - generic [ref=e8]:
        - button "Compartir Pasaporte" [ref=e9] [cursor=pointer]
        - link [ref=e18] [cursor=pointer]:
          - /url: /login
          - button "Iniciar Sesión" [ref=e19]
    - main [ref=e21]:
      - generic [ref=e22]:
        - generic [ref=e28]:
          - generic [ref=e29]:
            - heading "Pasaporte Vehicular Verificado" [level=1] [ref=e30]
            - generic [ref=e31]: ACTIVO
            - generic [ref=e33]: Modo demostración
          - paragraph [ref=e34]: "TOKEN PÚBLICO: engrain-px78912"
        - generic [ref=e35]:
          - text: Score de Integridad
          - generic [ref=e36]: 94/100
      - generic [ref=e40]:
        - strong [ref=e41]: "Expediente Demostrativo:"
        - text: Esta vista contiene datos simulados para validación de arquitectura de interfaz en el hackathon.
      - generic [ref=e42]:
        - generic [ref=e43]:
          - generic [ref=e45]:
            - heading "2022 Mazda CX-5 Signature AWD" [level=3] [ref=e46]
            - paragraph [ref=e47]: "PLACA: NXY-4821"
          - generic [ref=e53]:
            - generic [ref=e54]:
              - text: Kilometraje Certificado
              - paragraph [ref=e55]: 46,200 km
            - generic [ref=e59]:
              - text: Número de Serie (VIN)
              - paragraph [ref=e60]: 3N1AB7AP6HY218940
            - generic [ref=e61]:
              - text: Validación Odómetro
              - paragraph [ref=e62]: Sin anomalías
        - generic [ref=e66]:
          - heading "Garantía de Integridad" [level=3] [ref=e68]
          - generic [ref=e72]:
            - generic [ref=e73]:
              - generic [ref=e74]: "Total Intervenciones:"
              - generic [ref=e75]: 8 registradas
            - generic [ref=e76]:
              - generic [ref=e77]: "Alertas Activas:"
              - generic [ref=e78]: 0 críticas
            - generic [ref=e79]:
              - generic [ref=e80]: "Último Diagnóstico:"
              - generic [ref=e81]: Nov 2026
            - generic [ref=e82]: Este expediente no expone datos personales ni de titularidad previa, respetando la normativa de privacidad.
      - generic [ref=e83]:
        - generic [ref=e84]:
          - heading "Línea de Tiempo y Expediente de Servicio" [level=2] [ref=e85]
          - generic [ref=e88]: 4 EVENTOS CERTIFICADOS
        - generic [ref=e89]:
          - generic [ref=e90]:
            - generic [ref=e95]:
              - generic [ref=e96]:
                - paragraph [ref=e97]: Escaneo OBD2 Completo en Taller Autorizado
                - generic [ref=e98]: CERTIFICADO
              - paragraph [ref=e99]:
                - text: Precision Motors & Diagnostics •
                - generic [ref=e100]: 46,200 km
              - paragraph [ref=e101]: Protocolo CAN validado, 1 advertencia menor en sensor secundario resuelta.
            - generic [ref=e102]: 18 nov 2026
          - generic [ref=e106]:
            - generic [ref=e111]:
              - generic [ref=e112]:
                - paragraph [ref=e113]: Servicio Preventivo 40,000 km
                - generic [ref=e114]: CERTIFICADO
              - paragraph [ref=e115]:
                - text: Agencia Mazda Insurgentes •
                - generic [ref=e116]: 42,000 km
              - paragraph [ref=e117]: Sustitución de lubricante, filtros originales y revisión de 25 puntos de seguridad.
            - generic [ref=e118]: 14 oct 2026
          - generic [ref=e122]:
            - generic [ref=e128]:
              - generic [ref=e129]:
                - paragraph [ref=e130]: Verificación Ambiental y Emisiones
                - generic [ref=e131]: CERTIFICADO
              - paragraph [ref=e132]:
                - text: Centro de Verificación CDMX •
                - generic [ref=e133]: 34,100 km
              - paragraph [ref=e134]: Holograma 00 aprobado.
            - generic [ref=e135]: 2 may 2026
          - generic [ref=e139]:
            - generic [ref=e144]:
              - generic [ref=e145]:
                - paragraph [ref=e146]: Mantenimiento Preventivo 30,000 km
                - generic [ref=e147]: CERTIFICADO
              - paragraph [ref=e148]:
                - text: Precision Motors & Diagnostics •
                - generic [ref=e149]: 29,800 km
              - paragraph [ref=e150]: Rotación y alineación.
            - generic [ref=e151]: 20 nov 2025
    - contentinfo [ref=e155]:
      - paragraph [ref=e156]: ENGRAIN Driving Trust — Pasaporte Digital Vehicular Inmutable.
  - button "Abrir opciones de accesibilidad" [ref=e158] [cursor=pointer]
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
     |                                                                               ^ Error: [{"id":"color-contrast","impact":"serious","tags":["cat.color","wcag2aa","wcag143","TTv5","TT13.c","EN-301-549","EN-9.1.4.3","ACT","RGAAv4","RGAA-3.2.1"],"description":"Ensure the contrast between foreground and background colors meets WCAG 2 AA minimum contrast ratio thresholds","help":"Elements must meet minimum color contrast ratio thresholds","helpUrl":"https://dequeuniversity.com/rules/axe/4.14/color-contrast?application=playwright","nodes":[{"any":[{"id":"color-contrast","data":{"fgColor":"#16a34a","bgColor":"#1a352b","contrastRatio":4.01,"fontSize":"7.5pt (10px)","fontWeight":"normal","messageKey":null,"expectedContrastRatio":"4.5:1"},"relatedNodes":[{"html":"<span class=\"inline-flex items-center rounded-lg border tracking-wide uppercase font-mono select-none bg-trust-500/15 text-trust border-trust-500/30 px-2 gap-1 font-medium text-[10px] py-0\">CERTIFICADO</span>","target":[".bg-graphite-800\\/60.hover\\:border-graphite-500.transition-colors:nth-child(1) > .items-start.gap-3.flex > .space-y-0\\.5 > .gap-2.items-center.flex > .py-0.bg-trust-500\\/15.border-trust-500\\/30"]},{"html":"<div class=\"p-4 rounded-xl bg-graphite-800/60 border border-graphite-700/60 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:border-graphite-500 transition-colors\">","target":[".bg-graphite-800\\/60.hover\\:border-graphite-500.transition-colors:nth-child(1)"]},{"html":"<div class=\"min-h-screen bg-carbon text-platinum flex flex-col\">","target":[".min-h-screen"]}],"impact":"serious","message":"Element has insufficient color contrast of 4.01 (foreground color: #16a34a, background color: #1a352b, font size: 7.5pt (10px), font weight: normal). Expected contrast ratio of 4.5:1"}],"all":[],"none":[],"impact":"serious","html":"<span class=\"inline-flex items-center rounded-lg border tracking-wide uppercase font-mono select-none bg-trust-500/15 text-trust border-trust-500/30 px-2 gap-1 font-medium text-[10px] py-0\">CERTIFICADO</span>","target":[".bg-graphite-800\\/60.hover\\:border-graphite-500.transition-colors:nth-child(1) > .items-start.gap-3.flex > .space-y-0\\.5 > .gap-2.items-center.flex > .py-0.bg-trust-500\\/15.border-trust-500\\/30"],"failureSummary":"Fix any of the following:\n  Element has insufficient color contrast of 4.01 (foreground color: #16a34a, background color: #1a352b, font size: 7.5pt (10px), font weight: normal). Expected contrast ratio of 4.5:1"},{"any":[{"id":"color-contrast","data":{"fgColor":"#16a34a","bgColor":"#1a352b","contrastRatio":4.01,"fontSize":"7.5pt (10px)","fontWeight":"normal","messageKey":null,"expectedContrastRatio":"4.5:1"},"relatedNodes":[{"html":"<span class=\"inline-flex items-center rounded-lg border tracking-wide uppercase font-mono select-none bg-trust-500/15 text-trust border-trust-500/30 px-2 gap-1 font-medium text-[10px] py-0\">CERTIFICADO</span>","target":[".bg-graphite-800\\/60.hover\\:border-graphite-500.transition-colors:nth-child(2) > .items-start.gap-3.flex > .space-y-0\\.5 > .gap-2.items-center.flex > .py-0.bg-trust-500\\/15.border-trust-500\\/30"]},{"html":"<div class=\"p-4 rounded-xl bg-graphite-800/60 border border-graphite-700/60 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:border-graphite-500 transition-colors\">","target":[".bg-graphite-800\\/60.hover\\:border-graphite-500.transition-colors:nth-child(2)"]},{"html":"<div class=\"min-h-screen bg-carbon text-platinum flex flex-col\">","target":[".min-h-screen"]}],"impact":"serious","message":"Element has insufficient color contrast of 4.01 (foreground color: #16a34a, background color: #1a352b, font size: 7.5pt (10px), font weight: normal). Expected contrast ratio of 4.5:1"}],"all":[],"none":[],"impact":"serious","html":"<span class=\"inline-flex items-center rounded-lg border tracking-wide uppercase font-mono select-none bg-trust-500/15 text-trust border-trust-500/30 px-2 gap-1 font-medium text-[10px] py-0\">CERTIFICADO</span>","target":[".bg-graphite-800\\/60.hover\\:border-graphite-500.transition-colors:nth-child(2) > .items-start.gap-3.flex > .space-y-0\\.5 > .gap-2.items-center.flex > .py-0.bg-trust-500\\/15.border-trust-500\\/30"],"failureSummary":"Fix any of the following:\n  Element has insufficient color contrast of 4.01 (foreground color: #16a34a, background color: #1a352b, font size: 7.5pt (10px), font weight: normal). Expected contrast ratio of 4.5:1"},{"any":[{"id":"color-contrast","data":{"fgColor":"#16a34a","bgColor":"#1a352b","contrastRatio":4.01,"fontSize":"7.5pt (10px)","fontWeight":"normal","messageKey":null,"expectedContrastRatio":"4.5:1"},"relatedNodes":[{"html":"<span class=\"inline-flex items-center rounded-lg border tracking-wide uppercase font-mono select-none bg-trust-500/15 text-trust border-trust-500/30 px-2 gap-1 font-medium text-[10px] py-0\">CERTIFICADO</span>","target":[".bg-graphite-800\\/60.hover\\:border-graphite-500.transition-colors:nth-child(3) > .items-start.gap-3.flex > .space-y-0\\.5 > .gap-2.items-center.flex > .py-0.bg-trust-500\\/15.border-trust-500\\/30"]},{"html":"<div class=\"p-4 rounded-xl bg-graphite-800/60 border border-graphite-700/60 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:border-graphite-500 transition-colors\">","target":[".bg-graphite-800\\/60.hover\\:border-graphite-500.transition-colors:nth-child(3)"]},{"html":"<div class=\"min-h-screen bg-carbon text-platinum flex flex-col\">","target":[".min-h-screen"]}],"impact":"serious","message":"Element has insufficient color contrast of 4.01 (foreground color: #16a34a, background color: #1a352b, font size: 7.5pt (10px), font weight: normal). Expected contrast ratio of 4.5:1"}],"all":[],"none":[],"impact":"serious","html":"<span class=\"inline-flex items-center rounded-lg border tracking-wide uppercase font-mono select-none bg-trust-500/15 text-trust border-trust-500/30 px-2 gap-1 font-medium text-[10px] py-0\">CERTIFICADO</span>","target":[".bg-graphite-800\\/60.hover\\:border-graphite-500.transition-colors:nth-child(3) > .items-start.gap-3.flex > .space-y-0\\.5 > .gap-2.items-center.flex > .py-0.bg-trust-500\\/15.border-trust-500\\/30"],"failureSummary":"Fix any of the following:\n  Element has insufficient color contrast of 4.01 (foreground color: #16a34a, background color: #1a352b, font size: 7.5pt (10px), font weight: normal). Expected contrast ratio of 4.5:1"},{"any":[{"id":"color-contrast","data":{"fgColor":"#16a34a","bgColor":"#1a352b","contrastRatio":4.01,"fontSize":"7.5pt (10px)","fontWeight":"normal","messageKey":null,"expectedContrastRatio":"4.5:1"},"relatedNodes":[{"html":"<span class=\"inline-flex items-center rounded-lg border tracking-wide uppercase font-mono select-none bg-trust-500/15 text-trust border-trust-500/30 px-2 gap-1 font-medium text-[10px] py-0\">CERTIFICADO</span>","target":[".bg-graphite-800\\/60.hover\\:border-graphite-500.transition-colors:nth-child(4) > .items-start.gap-3.flex > .space-y-0\\.5 > .gap-2.items-center.flex > .py-0.bg-trust-500\\/15.border-trust-500\\/30"]},{"html":"<div class=\"p-4 rounded-xl bg-graphite-800/60 border border-graphite-700/60 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:border-graphite-500 transition-colors\">","target":[".bg-graphite-800\\/60.hover\\:border-graphite-500.transition-colors:nth-child(4)"]},{"html":"<div class=\"min-h-screen bg-carbon text-platinum flex flex-col\">","target":[".min-h-screen"]}],"impact":"serious","message":"Element has insufficient color contrast of 4.01 (foreground color: #16a34a, background color: #1a352b, font size: 7.5pt (10px), font weight: normal). Expected contrast ratio of 4.5:1"}],"all":[],"none":[],"impact":"serious","html":"<span class=\"inline-flex items-center rounded-lg border tracking-wide uppercase font-mono select-none bg-trust-500/15 text-trust border-trust-500/30 px-2 gap-1 font-medium text-[10px] py-0\">CERTIFICADO</span>","target":[".bg-graphite-800\\/60.hover\\:border-graphite-500.transition-colors:nth-child(4) > .items-start.gap-3.flex > .space-y-0\\.5 > .gap-2.items-center.flex > .py-0.bg-trust-500\\/15.border-trust-500\\/30"],"failureSummary":"Fix any of the following:\n  Element has insufficient color contrast of 4.01 (foreground color: #16a34a, background color: #1a352b, font size: 7.5pt (10px), font weight: normal). Expected contrast ratio of 4.5:1"}]}]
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