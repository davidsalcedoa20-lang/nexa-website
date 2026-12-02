// Frontend flow with a simulated account, never a production admin identity.
const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const assert = require('node:assert/strict');
let chromium;
try { ({ chromium } = require('playwright')); } catch { ({ chromium } = require('C:/Users/acer/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright')); }
const root = path.resolve(__dirname, '../..');
const user = { id: '10000000-0000-4000-8000-000000000001', aud: 'authenticated', role: 'authenticated', email: 'test@example.invalid', app_metadata: { provider: 'email' }, user_metadata: {}, created_at: new Date().toISOString() };
const token = [Buffer.from('{"alg":"HS256","typ":"JWT"}').toString('base64url'), Buffer.from(JSON.stringify({ sub: user.id, exp: Math.floor(Date.now() / 1000) + 3600, role: 'authenticated' })).toString('base64url'), 'local-simulation-only'].join('.');
let revoked = false;
let savedScopes=[];
let expectedScope='tasks:read projects:read';
const client = '10000000-0000-4000-8000-000000000002';
const server = http.createServer((req, res) => {
  const url = new URL(req.url, 'http://localhost');
  if (url.pathname === '/api/config') { res.setHeader('Content-Type', 'application/json'); return res.end(JSON.stringify({ SUPABASE_URL: 'https://mock.local', SUPABASE_ANON_KEY: 'mock-public-key' })); }
  const file = path.resolve(root, '.' + url.pathname);
  if (!file.startsWith(root + path.sep) || !fs.existsSync(file)) { res.statusCode = 404; return res.end(); }
  res.setHeader('Content-Type', file.endsWith('.html') ? 'text/html' : file.endsWith('.css') ? 'text/css' : file.endsWith('.js') ? 'text/javascript' : 'image/png');
  res.end(fs.readFileSync(file));
});
(async () => {
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const base = `http://127.0.0.1:${server.address().port}`;
  const browser = await chromium.launch({ headless: true, ...(process.env.MCP_TEST_BROWSER ? { executablePath: process.env.MCP_TEST_BROWSER } : { channel: 'chrome' }) });
  try {
    const page = await browser.newPage(); const errors = []; page.on('pageerror', e => errors.push(e.message));
    await page.route('https://mock.local/**', async route => {
      const data = route.request().url().includes('/token') ? { access_token: token, refresh_token: 'mock-refresh', expires_in: 3600, token_type: 'bearer', user } : user;
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(data) });
    });
    await page.route('**/mcp/oauth/account', async route => {
      const body = route.request().postDataJSON(); let data;
      if (body.action === 'inspect') data = { client_name: 'Asistente de prueba', user_name: 'Cuenta simulada', redirect_uri: 'https://client.example/callback', scopes: ['tasks:read', 'tasks:write','projects:read','projects:write','finance:read','finance:write'], previous_scopes:savedScopes, modules:[{id:'tasks',label:'Tareas'},{id:'projects',label:'Proyectos'},{id:'finance',label:'Finanzas'}] };
      else if (body.action === 'approve' || body.action === 'deny') {
        if (body.action === 'approve') {assert.equal(body.scope,expectedScope);savedScopes=body.scope.split(' ');}
        data = { redirect_url: 'https://client.example/callback?result=ok' };
      } else if (body.action === 'revoke') { revoked = true; data = { revoked: true }; }
      else data = { connections: [{ id: client, client_name: 'Asistente de prueba', scopes: ['tasks:read', 'tasks:write'], created_at: new Date().toISOString(), last_used_at: null, expires_at: '2099-01-01T00:00:00Z', revoked_at: revoked ? new Date().toISOString() : null }], history: [{ action: 'crear_tarea', title: 'Tarea de ejemplo', created_at: new Date().toISOString() }] };
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(data) });
    });
    await page.route('https://client.example/**', route => route.fulfill({ status: 200, contentType: 'text/html', body: '<p>Connected</p>' }));
    await page.goto(`${base}/conectar-ia.html`);
    await page.locator('#login').waitFor({ state: 'visible' });
    await page.fill('#email', user.email); await page.fill('#password', 'local-simulation'); await page.click('#loginForm button');
    await page.locator('#manage').waitFor({ state: 'visible' });
    await page.getByText('Tarea de ejemplo', { exact: false }).waitFor();
    await page.getByRole('button', { name: 'Desconectar', exact: true }).click();
    await page.getByText('Desconectada', { exact: true }).waitFor(); assert.equal(revoked, true);
    const query = new URLSearchParams({ client_id: client, redirect_uri: 'https://client.example/callback', response_type: 'code', state: 'test-state-123', code_challenge: 'x'.repeat(43), code_challenge_method: 'S256', resource: 'https://www.nexaorigin.com/mcp', scope: 'tasks:read tasks:write' });
    await page.goto(`${base}/conectar-ia.html?${query}`); await page.locator('#consent').waitFor({ state: 'visible' });
    for (const width of [390, 1440]) { await page.setViewportSize({ width, height: 900 }); assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false); }
    assert.equal(await page.locator('[data-scope="finance:read"]').isChecked(),false);
    await page.check('[data-scope="projects:write"]');assert.equal(await page.locator('[data-scope="projects:read"]').isChecked(),true);
    await page.check('#readOnly'); assert.equal(await page.locator('#writePermission').isVisible(), false);assert.equal(await page.locator('[data-scope="projects:write"]').isDisabled(),true);
    await page.getByRole('button', { name: 'Autorizar', exact: true }).click(); await page.waitForURL('https://client.example/**');
    savedScopes=['tasks:read','tasks:write','projects:read','projects:write','finance:read','finance:write'];
    expectedScope=savedScopes.join(' ');
    await page.goto(`${base}/conectar-ia.html?${query}`);await page.locator('#consent').waitFor({state:'visible'});
    assert.equal(await page.locator('#readOnly').isChecked(),false);
    assert.equal(await page.locator('[data-scope="finance:read"]').isChecked(),true);
    assert.equal(await page.locator('[data-scope="finance:write"]').isChecked(),true);
    await page.getByText('Mostramos los permisos guardados', {exact:false}).waitFor();
    await page.getByRole('button',{name:'Autorizar',exact:true}).click();await page.waitForURL('https://client.example/**');
    await page.goto(`${base}/conectar-ia.html?${query}`);await page.locator('#consent').waitFor({state:'visible'});
    await page.uncheck('[data-scope="finance:read"]');assert.equal(await page.locator('[data-scope="finance:write"]').isChecked(),false);
    expectedScope='tasks:read tasks:write projects:read projects:write';
    await page.getByRole('button',{name:'Autorizar',exact:true}).click();await page.waitForURL('https://client.example/**');
    assert.deepEqual(errors, []);
    console.log('PASS: login, history, revoke, consent, read-only, restored selections after returning and explicit permission removal; 390/1440px without overflow. No real account created.');
  } finally { await browser.close(); await new Promise(resolve => server.close(resolve)); }
})().catch(error => { console.error(error); server.close(); process.exitCode = 1; });
