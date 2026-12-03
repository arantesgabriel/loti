import { chromium, request } from 'playwright';
import { previewOrigin } from './qa-preview-origin.mjs';

const origin = previewOrigin(process.env.DEPLOY_URL);
const secret = process.env.VERCEL_AUTOMATION_BYPASS_SECRET;
if (!secret || secret.length < 16) throw new Error('Secret de bypass ausente ou inválido.');
const login = `${origin}/login`;
const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// Never persist request bodies, cookies, headers, traces or browser state.
let browser;
let probe;
try {
  probe = await request.newContext({ timeout: 15000, maxRedirects: 0 });
  async function protectedResponse(headers = {}) {
    const response = await probe.get(login, { headers, maxRedirects: 0 });
    const status = response.status();
    const location = response.headers().location || '';
    return status === 401 || status === 403 ||
      (status >= 300 && status < 400 && /^https:\/\/vercel\.com\//.test(location));
  }
  if (!await protectedResponse() || !await protectedResponse({ 'x-vercel-protection-bypass': 'invalid-qa-probe-value' })) {
    throw new Error('A proteção não rejeitou acesso sem secret ou com secret inválido.');
  }
  await probe.dispose();
  probe = undefined;

  browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({ serviceWorkers: 'block' });
  // Send the credential once to the verified origin; never follow redirects with it.
  let authorized = false;
  for (let attempt = 0; attempt < 4; attempt++) {
    try {
      const response = await context.request.get(login, {
        headers: { 'x-vercel-protection-bypass': secret, 'x-vercel-set-bypass-cookie': 'true' },
        timeout: 15000, maxRedirects: 0,
      });
      if (response.status() >= 200 && response.status() < 400) { authorized = true; break; }
    } catch { /* Retry without printing request details. */ }
    if (attempt < 3) await pause(3000 * (attempt + 1));
  }
  if (!authorized) throw new Error('Autenticação de Preview indisponível.');
  await context.route('**/*', async (route) => {
    if (new URL(route.request().url()).origin !== origin) return route.abort();
    return route.continue();
  });
  const page = await context.newPage();
  let scriptsLoaded = 0;
  page.on('response', (response) => {
    if (response.request().resourceType() === 'script' && response.ok() && new URL(response.url()).origin === origin) scriptsLoaded++;
  });
  await page.goto(login, { waitUntil: 'networkidle', timeout: 30000 });
  if (new URL(page.url()).origin !== origin || !(await page.locator('#login-email').isVisible())) {
    throw new Error('A página de login do Loti não foi carregada.');
  }
  await page.goto(`${origin}/signup`, { waitUntil: 'domcontentloaded', timeout: 30000 });
  if (new URL(page.url()).origin !== origin || new URL(page.url()).pathname !== '/signup') {
    throw new Error('A navegação interna do Loti falhou.');
  }
  await page.goto(login, { waitUntil: 'domcontentloaded', timeout: 30000 });
  await page.reload({ waitUntil: 'networkidle', timeout: 30000 });
  if (!(await page.locator('#login-email').isVisible()) || scriptsLoaded === 0) {
    throw new Error('A recarga ou os recursos do Loti falharam.');
  }
  console.log('Proteção, sessão Chromium, rotas internas, recarga e scripts validados.');
} catch {
  // Playwright error messages can contain request headers or session details.
  console.error('Falha segura na validação do Preview; revise proteção, URL e disponibilidade.');
  process.exitCode = 1;
} finally {
  if (probe) await probe.dispose();
  if (browser) await browser.close();
}
