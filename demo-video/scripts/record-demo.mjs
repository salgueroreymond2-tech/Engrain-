import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { existsSync, mkdirSync, readFileSync, readdirSync, renameSync, rmSync } from 'node:fs';
import { spawnSync } from 'node:child_process';

const require = createRequire(new URL('../../frontend/package.json', import.meta.url));
const { chromium } = require('@playwright/test');
const scriptDir = dirname(fileURLToPath(import.meta.url));
const repoRoot = resolve(scriptDir, '../..');
const demoRoot = join(repoRoot, 'demo-video');
const recordingsDir = join(demoRoot, 'recordings');
const baseUrl = (process.env.ENGRAIN_DEMO_URL || 'http://127.0.0.1:5173').replace(/\/$/, '');
const edgePath = process.env.ENGRAIN_BROWSER_PATH || [
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
].find((path) => existsSync(path));
const playwrightFfmpegDir = process.env.LOCALAPPDATA ? join(process.env.LOCALAPPDATA, 'ms-playwright') : '';
const playwrightFfmpeg = playwrightFfmpegDir && existsSync(playwrightFfmpegDir)
  ? readdirSync(playwrightFfmpegDir)
    .filter((name) => /^ffmpeg-\d+$/.test(name))
    .sort((a, b) => Number(b.slice(7)) - Number(a.slice(7)))
    .map((name) => join(playwrightFfmpegDir, name, 'ffmpeg-win64.exe'))
    .find((path) => existsSync(path))
  : undefined;
const ffmpegPath = process.env.FFMPEG_PATH || [
  'C:\\ffmpeg\\bin\\ffmpeg.exe',
  'C:\\Program Files\\ffmpeg\\bin\\ffmpeg.exe',
  'C:\\ProgramData\\chocolatey\\bin\\ffmpeg.exe',
].find((path) => path && existsSync(path)) || playwrightFfmpeg;
const logoPath = join(repoRoot, 'frontend', 'public', 'logo-light.png');
const logoData = readFileSync(logoPath).toString('base64');

if (!edgePath || !existsSync(edgePath)) {
  throw new Error('No encuentro Edge o Chrome. Define ENGRAIN_BROWSER_PATH con la ruta del navegador instalado.');
}

mkdirSync(recordingsDir, { recursive: true });

const longSteps = {
  opening: 12, problem: 13, login: 6, overview: 14, garage: 12,
  detail: 14, institutions: 13, diagnostics: 18, workshop: 15,
  workOrders: 14, closing: 11,
};
const shortSteps = {
  opening: 2, problem: 2, login: 1, overview: 3, garage: 2,
  detail: 3, institutions: 3, diagnostics: 4, workshop: 3,
  workOrders: 3, closing: 2,
};

const sleep = (ms) => new Promise((resolvePromise) => setTimeout(resolvePromise, ms));

async function editorialCard(page, { eyebrow, title, subtitle, duration }) {
  await page.setContent(`<!doctype html>
    <html lang="es"><head><meta charset="utf-8"><style>
      *{box-sizing:border-box} html,body{width:100%;height:100%;margin:0}
      body{display:grid;place-items:center;background:#D8C8B3;color:#202830;font-family:Inter,Arial,sans-serif}
      main{width:100%;height:100%;padding:92px 130px;display:flex;flex-direction:column;justify-content:center;position:relative;overflow:hidden}
      .rule{width:78px;height:5px;background:#00B8A9;margin:0 0 28px;border-radius:3px}
      img{width:430px;height:auto;object-fit:contain;margin-bottom:72px}
      .eyebrow{font:700 17px Arial,sans-serif;letter-spacing:.18em;text-transform:uppercase;color:#00796F;margin-bottom:18px}
      h1{font:700 55px/1.12 Arial,sans-serif;letter-spacing:-1.5px;max-width:1250px;margin:0 0 18px}
      p{font:400 26px/1.45 Arial,sans-serif;max-width:1200px;margin:0;color:#37424A}
      footer{position:absolute;bottom:56px;left:130px;right:130px;display:flex;justify-content:space-between;align-items:center;font:600 14px Arial,sans-serif;letter-spacing:.14em;color:#35434C}
      footer span:last-child{color:#00796F}
    </style></head><body><main>
      <div class="rule"></div>
      <img alt="Engrain" src="data:image/png;base64,${logoData}">
      <div class="eyebrow">${eyebrow}</div><h1>${title}</h1><p>${subtitle}</p>
      <footer><span>ENGRAIN · AUTOMOTIVE TRUST</span><span>DRIVING TRUST</span></footer>
    </main></body></html>`);
  await page.waitForTimeout(duration * 1_000);
}

async function caption(page, text) {
  await page.evaluate((captionText) => {
    document.getElementById('engrain-demo-caption')?.remove();
    const bar = document.createElement('div');
    bar.id = 'engrain-demo-caption';
    bar.textContent = captionText;
    Object.assign(bar.style, {
      position: 'fixed', bottom: '32px', left: '8%', right: '8%', zIndex: '2147483647',
      padding: '17px 24px', borderRadius: '12px', background: 'rgba(17,19,24,.91)',
      border: '1px solid rgba(0,184,169,.6)', color: '#F5F8FA',
      font: '600 20px/1.35 Inter, Arial, sans-serif', textAlign: 'center',
      boxShadow: '0 10px 30px rgba(0,0,0,.25)',
    });
    document.body.appendChild(bar);
  }, text);
}

async function holdScene(page, label, duration) {
  await caption(page, label);
  await page.waitForTimeout(duration * 1_000);
  await page.evaluate(() => document.getElementById('engrain-demo-caption')?.remove());
}

async function recordVariant(browser, variant, steps) {
  const startedAt = Date.now();
  const rawDir = join(recordingsDir, `.raw-${variant}-${Date.now()}`);
  mkdirSync(rawDir, { recursive: true });
  const context = await browser.newContext({
    viewport: { width: 1920, height: 1080 },
    deviceScaleFactor: 1,
    colorScheme: 'dark',
    reducedMotion: 'reduce',
    recordVideo: { dir: rawDir, size: { width: 1920, height: 1080 } },
  });
  const page = await context.newPage();
  page.setDefaultTimeout(12_000);
  const pageErrors = [];
  page.on('pageerror', (error) => pageErrors.push(error.message));

  await editorialCard(page, {
    eyebrow: 'Automotive technology', title: 'Cada vehículo tiene una historia.',
    subtitle: 'Engrain organiza la información disponible para impulsar una experiencia más transparente.',
    duration: steps.opening,
  });
  await editorialCard(page, {
    eyebrow: 'El reto', title: 'La información suele estar dispersa.',
    subtitle: 'Mantenimientos, lecturas y documentos pueden vivir en lugares distintos. Engrain reúne los registros autorizados y muestra cuándo falta información.',
    duration: steps.problem,
  });

  await page.goto(`${baseUrl}/login`, { waitUntil: 'domcontentloaded' });
  await page.getByRole('button', { name: 'Demo Propietario', exact: true }).click();
  await page.getByRole('heading', { name: 'Mi Cochera Digital' }).waitFor();
  await page.getByText(/Consultando tus veh/).waitFor({ state: 'hidden' });
  await page.getByText(/2022 Mazda CX-5/).waitFor();
  await holdScene(page, 'Vista de propietario · sesión local de demostración', steps.overview);

  await page.locator('a[href="/owner/garage"]').first().click();
  await page.getByRole('heading', { name: 'Mi garaje' }).waitFor();
  await page.getByText(/Cargando tu garaje digital/).waitFor({ state: 'hidden' });
  await page.getByText(/2022 Mazda/).waitFor();
  await holdScene(page, 'Vehículos de ejemplo · registros identificados como demostración', steps.garage);

  await page.locator('a[href^="/owner/vehicles/"]').first().click();
  await page.getByText('Historial de instituciones', { exact: true }).waitFor();
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
  await holdScene(page, 'Ficha del vehículo · consulta institucional manual, sin resultados automáticos', steps.detail);
  const institutions = page.getByText('Historial de instituciones', { exact: true });
  await institutions.scrollIntoViewIfNeeded();
  await holdScene(page, 'Hacienda · INS · DEKRA · COSEVI: acceso a portales oficiales', steps.institutions);

  await page.locator('a[href="/owner/diagnostics"]').first().click();
  await page.getByRole('heading', { name: 'Diagnósticos del vehículo' }).waitFor();
  await page.getByText('P0420', { exact: true }).waitFor();
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
  await holdScene(page, 'Lectura OBD2 simulada · no hay conexión física Bluetooth', steps.diagnostics);

  await page.getByRole('button', { name: /Ir a Taller/ }).click();
  await page.getByRole('heading', { name: 'Consola de Gestión del Taller' }).waitFor();
  await holdScene(page, 'Módulo de taller · interfaz y registros en modo de demostración', steps.workshop);

  await page.locator('a[href="/workshop/work-orders"]').first().click();
  await page.getByText('Mantenimiento Mayor 80,000 km y Escaneo OBD2').waitFor();
  await holdScene(page, 'Órdenes de trabajo de ejemplo · no se insertaron datos en producción', steps.workOrders);

  await editorialCard(page, {
    eyebrow: 'ENGRAIN', title: 'Driving Trust.',
    subtitle: 'Información vehicular organizada, con procedencia y límites visibles.',
    duration: steps.closing,
  });

  const video = page.video();
  await context.close();
  const rawVideoPath = await video.path();
  const elapsedSeconds = Number(((Date.now() - startedAt) / 1_000).toFixed(1));
  const label = variant === 'short' ? 'ENGRAIN_Demo_Resumen_30s' : 'ENGRAIN_Demo_Oficial_1080p';
  const webmPath = join(recordingsDir, `${label}.webm`);
  if (existsSync(webmPath)) rmSync(webmPath);
  renameSync(rawVideoPath, webmPath);
  rmSync(rawDir, { recursive: true, force: true });

  let mp4Path = null;
  let conversionNote = 'No MP4/H.264 converter available; keeping the WebM video.';
  if (ffmpegPath) {
    const encoderCheck = spawnSync(ffmpegPath, ['-encoders'], { encoding: 'utf8', windowsHide: true });
    const supportsH264 = `${encoderCheck.stdout || ''}${encoderCheck.stderr || ''}`.includes('libx264');
    if (supportsH264) {
    const candidate = join(demoRoot, 'exports', `${label}.mp4`);
    mkdirSync(dirname(candidate), { recursive: true });
    const converted = spawnSync(ffmpegPath, [
      '-y', '-i', webmPath, '-vf', 'fps=30,scale=1920:1080:flags=lanczos',
      '-c:v', 'libx264', '-preset', 'fast', '-crf', '20', '-pix_fmt', 'yuv420p', '-an', candidate,
    ], { stdio: 'inherit' });
    if (converted.status === 0 && existsSync(candidate)) mp4Path = candidate;
    else conversionNote = 'FFmpeg tiene codificador H.264, pero falló la conversión; se conserva el video WebM.';
    } else {
      conversionNote = 'FFmpeg was detected but has no H.264 encoder; keeping the WebM video.';
    }
  }

  const probe = ffmpegPath ? spawnSync(ffmpegPath, ['-i', mp4Path || webmPath], { encoding: 'utf8', windowsHide: true }) : null;
  const probeOutput = `${probe?.stderr || ''}${probe?.stdout || ''}`;
  const durationMatch = probeOutput.match(/Duration:\s*(\d+):(\d+):(\d+(?:\.\d+)?)/);
  const durationSeconds = durationMatch
    ? Number(durationMatch[1]) * 3600 + Number(durationMatch[2]) * 60 + Number(durationMatch[3])
    : elapsedSeconds;

  const report = {
    variant,
    resolution: '1920x1080',
    frameRateFps: mp4Path ? 30 : 25,
    durationSeconds,
    browser: edgePath,
    baseUrl,
    video: mp4Path || webmPath,
    format: mp4Path ? 'MP4/H.264, sin audio' : 'WebM, sin audio',
    pageErrors,
    note: mp4Path ? 'Se generó MP4/H.264 sin audio.' : conversionNote,
  };
  console.log(JSON.stringify(report, null, 2));
  await page.close().catch(() => undefined);
  if (pageErrors.length) throw new Error(`La grabación produjo errores de página: ${pageErrors.join(' | ')}`);
}

const browser = await chromium.launch({
  headless: true,
  executablePath: edgePath,
  args: ['--disable-background-networking', '--disable-extensions', '--no-first-run'],
});

try {
  const variants = process.argv.includes('--short-only') ? ['short']
    : process.argv.includes('--long-only') ? ['long']
      : ['long', 'short'];
  for (const variant of variants) {
    await recordVariant(browser, variant, variant === 'short' ? shortSteps : longSteps);
  }
} finally {
  await browser.close();
}
