# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: accessibility.spec.ts >> owner-dashboard has no serious axe violations
- Location: e2e\accessibility.spec.ts:11:3

# Error details

```
Error: [{"id":"color-contrast","impact":"serious","tags":["cat.color","wcag2aa","wcag143","TTv5","TT13.c","EN-301-549","EN-9.1.4.3","ACT","RGAAv4","RGAA-3.2.1"],"description":"Ensure the contrast between foreground and background colors meets WCAG 2 AA minimum contrast ratio thresholds","help":"Elements must meet minimum color contrast ratio thresholds","helpUrl":"https://dequeuniversity.com/rules/axe/4.14/color-contrast?application=playwright","nodes":[{"any":[{"id":"color-contrast","data":{"fgColor":"#16a34a","bgColor":"#183328","contrastRatio":4.12,"fontSize":"8.3pt (11px)","fontWeight":"normal","messageKey":null,"expectedContrastRatio":"4.5:1"},"relatedNodes":[{"html":"<span class=\"inline-flex items-center rounded-lg border tracking-wide uppercase font-mono select-none bg-trust-500/15 text-trust border-trust-500/30 text-[11px] px-2 py-0.5 gap-1 font-medium\"><span class=\"w-1.5 h-1.5 rounded-full shrink-0 bg-trust\"></span>OWNER</span>","target":[".py-3 > .bg-trust-500\\/15.border-trust-500\\/30.py-0\\.5"]},{"html":"<div class=\"px-4 py-3 bg-graphite-800/40 border-b border-graphite-700/40 flex items-center justify-between\">","target":[".py-3"]},{"html":"<aside class=\"hidden md:flex flex-col bg-carbon-900 border-r border-graphite-700/60 h-screen sticky top-0 transition-all duration-300 z-30 select-none w-64\">","target":["aside"]}],"impact":"serious","message":"Element has insufficient color contrast of 4.12 (foreground color: #16a34a, background color: #183328, font size: 8.3pt (11px), font weight: normal). Expected contrast ratio of 4.5:1"}],"all":[],"none":[],"impact":"serious","html":"<span class=\"inline-flex items-center rounded-lg border tracking-wide uppercase font-mono select-none bg-trust-500/15 text-trust border-trust-500/30 text-[11px] px-2 py-0.5 gap-1 font-medium\"><span class=\"w-1.5 h-1.5 rounded-full shrink-0 bg-trust\"></span>OWNER</span>","target":[".py-3 > .bg-trust-500\\/15.border-trust-500\\/30.py-0\\.5"],"failureSummary":"Fix any of the following:\n  Element has insufficient color contrast of 4.12 (foreground color: #16a34a, background color: #183328, font size: 8.3pt (11px), font weight: normal). Expected contrast ratio of 4.5:1"},{"any":[{"id":"color-contrast","data":{"fgColor":"#aab4c3","bgColor":"#ffffff","contrastRatio":2.09,"fontSize":"7.5pt (10px)","fontWeight":"normal","messageKey":null,"expectedContrastRatio":"4.5:1"},"relatedNodes":[{"html":"<header class=\"h-16 bg-white border-b border-secondary-800/60 sticky top-0 z-20 backdrop-blur-md px-4 sm:px-6 flex items-center justify-between\">","target":["header"]}],"impact":"serious","message":"Element has insufficient color contrast of 2.09 (foreground color: #aab4c3, background color: #ffffff, font size: 7.5pt (10px), font weight: normal). Expected contrast ratio of 4.5:1"}],"all":[],"none":[],"impact":"serious","html":"<span class=\"inline-flex items-center rounded-lg border tracking-wide uppercase font-mono select-none bg-transparent text-graphite-400 border-graphite-600 px-2 py-0.5 gap-1 font-medium text-[10px]\">API v1 Conectada</span>","target":[".border-graphite-600.bg-transparent.py-0\\.5"],"failureSummary":"Fix any of the following:\n  Element has insufficient color contrast of 2.09 (foreground color: #aab4c3, background color: #ffffff, font size: 7.5pt (10px), font weight: normal). Expected contrast ratio of 4.5:1"},{"any":[{"id":"color-contrast","data":{"fgColor":"#007c72","bgColor":"#e6f2f1","contrastRatio":4.44,"fontSize":"9.0pt (12px)","fontWeight":"normal","messageKey":null,"expectedContrastRatio":"4.5:1"},"relatedNodes":[{"html":"<a class=\"inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-primary/10 border border-primary/30 text-primary hover:bg-primary hover:text-white transition-all shadow-sm\" title=\"Ver demo del Pasaporte Digital Público\" href=\"/passport/engrain-px78912\" target=\"_blank\">","target":[".bg-primary\\/10"]},{"html":"<header class=\"h-16 bg-white border-b border-secondary-800/60 sticky top-0 z-20 backdrop-blur-md px-4 sm:px-6 flex items-center justify-between\">","target":["header"]}],"impact":"serious","message":"Element has insufficient color contrast of 4.44 (foreground color: #007c72, background color: #e6f2f1, font size: 9.0pt (12px), font weight: normal). Expected contrast ratio of 4.5:1"}],"all":[],"none":[],"impact":"serious","html":"<span>Pasaporte Demo</span>","target":[".bg-primary\\/10 > span"],"failureSummary":"Fix any of the following:\n  Element has insufficient color contrast of 4.44 (foreground color: #007c72, background color: #e6f2f1, font size: 9.0pt (12px), font weight: normal). Expected contrast ratio of 4.5:1"}]}]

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
    - complementary [ref=e5]:
      - generic [ref=e6]:
        - link [ref=e7] [cursor=pointer]:
          - /url: /owner
          - img "ENGRAIN" [ref=e8]
        - button "Colapsar menú" [ref=e9] [cursor=pointer]
      - generic [ref=e12]:
        - generic [ref=e13]: Módulo Propietario
        - generic [ref=e14]: OWNER
      - navigation [ref=e16]:
        - link "Mi Cochera" [ref=e17] [cursor=pointer]:
          - /url: /owner
        - link "Mis Vehículos" [ref=e24] [cursor=pointer]:
          - /url: /owner/garage
        - link "Mantenimientos" [ref=e31] [cursor=pointer]:
          - /url: /owner/maintenance
        - link "Diagnósticos OBD2 Connect" [ref=e36] [cursor=pointer]:
          - /url: /owner/diagnostics
          - generic [ref=e40]: Diagnósticos OBD2
          - generic [ref=e41]: Connect
        - link "Pasaporte Digital" [ref=e42] [cursor=pointer]:
          - /url: /owner/passport
        - generic [ref=e51]:
          - paragraph [ref=e52]:
            - text: ENGRAIN AI
            - generic [ref=e53]: MVP
          - paragraph [ref=e54]: Asistente y diagnóstico OBD2
      - generic [ref=e56]:
        - generic [ref=e57]:
          - paragraph [ref=e58]: Propietario Demo
          - paragraph [ref=e59]: demo@engrain.io
        - button "Cerrar sesión" [ref=e60] [cursor=pointer]
    - generic [ref=e64]:
      - banner [ref=e65]:
        - generic [ref=e67]:
          - generic [ref=e68]: Portal Propietario
          - generic [ref=e69]: /
          - generic [ref=e70]: API v1 Conectada
        - generic [ref=e71]:
          - button "Ir a Taller" [ref=e72] [cursor=pointer]
          - link "Pasaporte Demo" [ref=e78] [cursor=pointer]:
            - /url: /passport/engrain-px78912
          - button "Notificaciones vehiculares" [ref=e84] [cursor=pointer]
          - button "E" [ref=e91] [cursor=pointer]
      - main [ref=e93]:
        - generic [ref=e94]:
          - generic [ref=e96]:
            - generic [ref=e97]:
              - heading "Mi Cochera Digital" [level=1] [ref=e99]
              - paragraph [ref=e100]: Supervisión en tiempo real de tus vehículos, servicios preventivos y pasaporte de confianza.
            - link [ref=e103] [cursor=pointer]:
              - /url: /owner/garage
              - button "Agregar Vehículo" [ref=e104]
          - generic [ref=e108]:
            - generic [ref=e109]:
              - generic [ref=e111]:
                - paragraph [ref=e112]: Vehículos en Garaje
                - paragraph [ref=e113]: "4"
              - generic [ref=e119]: Registrados y custodiados
            - generic [ref=e121]:
              - generic [ref=e123]:
                - paragraph [ref=e124]: Score de Confianza
                - paragraph [ref=e125]: 94/100
              - generic [ref=e130]:
                - generic [ref=e131]: Excelente
                - generic [ref=e135]: Mazda CX-5 Signature
            - generic [ref=e136]:
              - generic [ref=e138]:
                - paragraph [ref=e139]: Próximo Servicio
                - paragraph [ref=e140]: en 3,800 km
              - generic [ref=e144]: Rotación y alineación
            - generic [ref=e146]:
              - generic [ref=e148]:
                - paragraph [ref=e149]: Diagnóstico OBD2
                - paragraph [ref=e150]: Saludable
              - generic [ref=e154]:
                - generic [ref=e155]: 0 DTCs graves
                - generic [ref=e159]: Sensor CAN actualizado
          - generic [ref=e160]:
            - generic [ref=e161]:
              - generic [ref=e162]:
                - generic [ref=e163]:
                  - generic [ref=e164]:
                    - heading "2022 Mazda CX-5 Signature AWD" [level=3] [ref=e165]
                    - generic [ref=e166]: PRINCIPAL
                  - paragraph [ref=e167]: "PLACA: NXY-4821 • VIN: 3N1AB7AP6HY218940"
                - link [ref=e168] [cursor=pointer]:
                  - /url: /owner/vehicles/veh-001
                  - button "Ver expediente" [ref=e169]
              - generic [ref=e174]:
                - generic [ref=e175]:
                  - generic [ref=e176]:
                    - text: Kilometraje Certificado
                    - paragraph [ref=e177]: 46,200 km
                  - generic [ref=e181]:
                    - text: Origen de Datos
                    - paragraph [ref=e182]: OBD2 Directo
                  - generic [ref=e183]:
                    - text: Pasaporte Digital
                    - link "Activo y Compartible" [ref=e185] [cursor=pointer]:
                      - /url: /owner/passport
                - generic [ref=e194]:
                  - paragraph [ref=e195]: Recomendación ENGRAIN AI
                  - paragraph [ref=e196]: Tu vehículo tiene buen rendimiento de combustible y el sistema catalítico opera dentro de tolerancias.
            - generic [ref=e198]:
              - generic [ref=e199]:
                - heading "Pasaporte Compartible" [level=3] [ref=e204]
                - generic [ref=e205]: TOKEN ACTIVO
              - generic [ref=e206]:
                - paragraph [ref=e207]: ¿Vas a vender o rentar tu automóvil? Comparte el enlace público verificado. Tus datos privados nunca se revelarán.
                - generic [ref=e208]: engrain.io/passport/engrain-px78912
                - link [ref=e209] [cursor=pointer]:
                  - /url: /owner/passport
                  - button "Gestionar Privacidad del Pasaporte" [ref=e210]
  - button "Abrir opciones de accesibilidad" [ref=e213] [cursor=pointer]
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
     |                                                                               ^ Error: [{"id":"color-contrast","impact":"serious","tags":["cat.color","wcag2aa","wcag143","TTv5","TT13.c","EN-301-549","EN-9.1.4.3","ACT","RGAAv4","RGAA-3.2.1"],"description":"Ensure the contrast between foreground and background colors meets WCAG 2 AA minimum contrast ratio thresholds","help":"Elements must meet minimum color contrast ratio thresholds","helpUrl":"https://dequeuniversity.com/rules/axe/4.14/color-contrast?application=playwright","nodes":[{"any":[{"id":"color-contrast","data":{"fgColor":"#16a34a","bgColor":"#183328","contrastRatio":4.12,"fontSize":"8.3pt (11px)","fontWeight":"normal","messageKey":null,"expectedContrastRatio":"4.5:1"},"relatedNodes":[{"html":"<span class=\"inline-flex items-center rounded-lg border tracking-wide uppercase font-mono select-none bg-trust-500/15 text-trust border-trust-500/30 text-[11px] px-2 py-0.5 gap-1 font-medium\"><span class=\"w-1.5 h-1.5 rounded-full shrink-0 bg-trust\"></span>OWNER</span>","target":[".py-3 > .bg-trust-500\\/15.border-trust-500\\/30.py-0\\.5"]},{"html":"<div class=\"px-4 py-3 bg-graphite-800/40 border-b border-graphite-700/40 flex items-center justify-between\">","target":[".py-3"]},{"html":"<aside class=\"hidden md:flex flex-col bg-carbon-900 border-r border-graphite-700/60 h-screen sticky top-0 transition-all duration-300 z-30 select-none w-64\">","target":["aside"]}],"impact":"serious","message":"Element has insufficient color contrast of 4.12 (foreground color: #16a34a, background color: #183328, font size: 8.3pt (11px), font weight: normal). Expected contrast ratio of 4.5:1"}],"all":[],"none":[],"impact":"serious","html":"<span class=\"inline-flex items-center rounded-lg border tracking-wide uppercase font-mono select-none bg-trust-500/15 text-trust border-trust-500/30 text-[11px] px-2 py-0.5 gap-1 font-medium\"><span class=\"w-1.5 h-1.5 rounded-full shrink-0 bg-trust\"></span>OWNER</span>","target":[".py-3 > .bg-trust-500\\/15.border-trust-500\\/30.py-0\\.5"],"failureSummary":"Fix any of the following:\n  Element has insufficient color contrast of 4.12 (foreground color: #16a34a, background color: #183328, font size: 8.3pt (11px), font weight: normal). Expected contrast ratio of 4.5:1"},{"any":[{"id":"color-contrast","data":{"fgColor":"#aab4c3","bgColor":"#ffffff","contrastRatio":2.09,"fontSize":"7.5pt (10px)","fontWeight":"normal","messageKey":null,"expectedContrastRatio":"4.5:1"},"relatedNodes":[{"html":"<header class=\"h-16 bg-white border-b border-secondary-800/60 sticky top-0 z-20 backdrop-blur-md px-4 sm:px-6 flex items-center justify-between\">","target":["header"]}],"impact":"serious","message":"Element has insufficient color contrast of 2.09 (foreground color: #aab4c3, background color: #ffffff, font size: 7.5pt (10px), font weight: normal). Expected contrast ratio of 4.5:1"}],"all":[],"none":[],"impact":"serious","html":"<span class=\"inline-flex items-center rounded-lg border tracking-wide uppercase font-mono select-none bg-transparent text-graphite-400 border-graphite-600 px-2 py-0.5 gap-1 font-medium text-[10px]\">API v1 Conectada</span>","target":[".border-graphite-600.bg-transparent.py-0\\.5"],"failureSummary":"Fix any of the following:\n  Element has insufficient color contrast of 2.09 (foreground color: #aab4c3, background color: #ffffff, font size: 7.5pt (10px), font weight: normal). Expected contrast ratio of 4.5:1"},{"any":[{"id":"color-contrast","data":{"fgColor":"#007c72","bgColor":"#e6f2f1","contrastRatio":4.44,"fontSize":"9.0pt (12px)","fontWeight":"normal","messageKey":null,"expectedContrastRatio":"4.5:1"},"relatedNodes":[{"html":"<a class=\"inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-primary/10 border border-primary/30 text-primary hover:bg-primary hover:text-white transition-all shadow-sm\" title=\"Ver demo del Pasaporte Digital Público\" href=\"/passport/engrain-px78912\" target=\"_blank\">","target":[".bg-primary\\/10"]},{"html":"<header class=\"h-16 bg-white border-b border-secondary-800/60 sticky top-0 z-20 backdrop-blur-md px-4 sm:px-6 flex items-center justify-between\">","target":["header"]}],"impact":"serious","message":"Element has insufficient color contrast of 4.44 (foreground color: #007c72, background color: #e6f2f1, font size: 9.0pt (12px), font weight: normal). Expected contrast ratio of 4.5:1"}],"all":[],"none":[],"impact":"serious","html":"<span>Pasaporte Demo</span>","target":[".bg-primary\\/10 > span"],"failureSummary":"Fix any of the following:\n  Element has insufficient color contrast of 4.44 (foreground color: #007c72, background color: #e6f2f1, font size: 9.0pt (12px), font weight: normal). Expected contrast ratio of 4.5:1"}]}]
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