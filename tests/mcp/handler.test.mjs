import test from 'node:test';
import assert from 'node:assert/strict';
import { createHandler, hash, TOOLS, RESOURCE, ISSUER, validateInput, validRedirect } from '../../supabase/functions/nexa-mcp/handler.mjs';

const token = 'a'.repeat(64);
const make = (overrides = {}) => createHandler({ rpc: async action => action === 'authenticate' ? { id: 'session', scopes: ['tasks:read', 'tasks:write'] } : {}, browserUser: async () => ({ id: 'test-user' }), ...overrides });
const post = (path, body, headers = {}) => new Request(`https://www.nexaorigin.com${path}`, { method: 'POST', headers: { 'Content-Type': 'application/json', ...headers }, body: JSON.stringify(body) });
const call = (name, args = {}) => post('/mcp', { jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name, arguments: args } }, { Authorization: `Bearer ${token}` });

test('MCP discovery binds resource, issuer, PKCE and token method', async () => {
  const h = make();
  const resource = await (await h(new Request('https://www.nexaorigin.com/.well-known/oauth-protected-resource'))).json();
  assert.equal(resource.resource, RESOURCE); assert.deepEqual(resource.authorization_servers, [ISSUER]);
  const auth = await (await h(new Request('https://www.nexaorigin.com/.well-known/oauth-authorization-server/mcp/oauth'))).json();
  assert.deepEqual(auth.code_challenge_methods_supported, ['S256']); assert.equal(auth.issuer, ISSUER);
});
test('unauthorized callers receive OAuth discovery without exposing tools or data', async () => {
  let calls = 0; const h = make({ rpc: async () => { calls++; } });
  const res = await h(post('/mcp', { jsonrpc: '2.0', id: 1, method: 'tools/list' }));
  assert.equal(res.status, 401); assert.match(res.headers.get('www-authenticate'), /oauth-protected-resource/); assert.equal(calls, 0);
});
test('Supabase gateway and external rewrite paths normalize to the same MCP endpoint', async () => {
  for (const path of ['/mcp','/nexa-mcp/mcp','/functions/v1/nexa-mcp/mcp']) {
    const res = await make()(post(path, { jsonrpc: '2.0', id: 1, method: 'tools/list' }));
    assert.equal(res.status, 401);
    assert.equal((await make()(new Request(`https://www.nexaorigin.com${path}`))).status, 401);
  }
});
test('rejects hostile Origin before any database call', async () => {
  const res = await make()(post('/mcp', {}, { Origin: 'https://evil.example' })); assert.equal(res.status, 403);
});
test('rejects oversized bodies and JSON-RPC batches', async () => {
  assert.equal((await make()(post('/mcp', { x: 'x'.repeat(33000) }))).status, 413);
  assert.equal((await make()(post('/mcp', [], { Authorization: `Bearer ${token}` }))).status, 400);
});
test('read-only connections cannot list or call write tools', async () => {
  let wrote = false;
  const h = make({ rpc: async action => {
    if (action === 'authenticate') return { id: 's', scopes: ['tasks:read'] };
    if (action === 'tool') wrote = true; return {};
  } });
  const list = await (await h(post('/mcp', { jsonrpc: '2.0', id: 1, method: 'tools/list' }, { Authorization: `Bearer ${token}` }))).json();
  assert.ok(list.result.tools.every(t => t.annotations.readOnlyHint));
  const result = await (await h(call('crear_tarea', { source: 'agenda', title: 'Test', date: '2026-12-02', operation_id: crypto.randomUUID() }))).json();
  assert.equal(result.result.isError, true); assert.equal(wrote, false);
});
test('tokens are hashed before database use; tool output returns structured results', async () => {
  const h = make({ rpc: async (action, args) => {
    if (action === 'rate') return {};
    assert.equal(args.token_hash, await hash(token)); assert.notEqual(args.token_hash, token);
    return action === 'authenticate' ? { id: 's', scopes: ['tasks:read'] } : { items: [] };
  } });
  const res = await (await h(call('buscar_tareas'))).json(); assert.deepEqual(res.result.structuredContent, { data: { items: [] } });
});
test('registration rejects open redirects and requires public-client PKCE', async () => {
  for (const bad of ['javascript:alert(1)', 'https://example.com/#fragment', 'https://user:pw@example.com/callback', 'http://example.com']) {
    assert.equal(validRedirect(bad), false);
    assert.equal((await make()(post('/mcp/oauth/register', { redirect_uris: [bad] }))).status, 400);
  }
  assert.equal(validRedirect('http://localhost:3210/callback'), true);
  assert.equal((await make()(post('/mcp/oauth/register', { redirect_uris: ['https://chatgpt.com/callback'], token_endpoint_auth_method: 'client_secret_post' }))).status, 400);
});
test('token endpoint checks audience and transforms PKCE verifier', async () => {
  let exchanged = false;
  const h = make({ rpc: async (action, args) => {
    if (action === 'exchange') { exchanged = true; assert.equal(args.challenge.length, 43); assert.equal(args.code_hash, await hash('code')); return { scopes: ['tasks:read'] }; } return {};
  } });
  const body = { grant_type: 'authorization_code', client_id: 'client', code: 'code', code_verifier: 'x'.repeat(43), resource: 'wrong' };
  assert.equal((await h(post('/mcp/oauth/token', body))).status, 400); assert.equal(exchanged, false);
  const result = await (await h(post('/mcp/oauth/token', { ...body, resource: RESOURCE }))).json();
  assert.equal(result.access_token.length, 64); assert.equal(result.refresh_token.length, 64); assert.equal(exchanged, true);
});
test('invalid or expired browser login cannot authorize a connection', async () => {
  const h = make({ browserUser: async () => null });
  assert.equal((await h(post('/mcp/oauth/account', { action: 'approve' }, { Authorization: 'Bearer invalid' }))).status, 401);
});
test('rate-limited attempts return 429', async () => {
  const h = make({ rpc: async () => ({ rate_limited: true }) });
  assert.equal((await h(post('/mcp/oauth/register', { redirect_uris: ['https://chatgpt.com/callback'] }))).status, 429);
});
test('validation rejects extra fields, invalid dates, ids and ambiguous source', () => {
  const tool = TOOLS.find(t => t.name === 'actualizar_tarea');
  const args = { source: 'agenda', task_id: crypto.randomUUID(), operation_id: crypto.randomUUID(), expected_updated_at: new Date().toISOString(), patch: { status: 'completed' } };
  assert.doesNotThrow(() => validateInput(tool.inputSchema, args));
  for (const bad of [{ ...args, user_id: 'other' }, { ...args, source: 'finance' }, { ...args, patch: { date: '2026-02-31' } }, { ...args, task_id: 'other' }]) assert.throws(() => validateInput(tool.inputSchema, bad));
});
