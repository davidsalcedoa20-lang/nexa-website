import { supabase } from './supabase.js';
const $ = id => document.getElementById(id);
const params = new URLSearchParams(location.search);
const oauthKeys = ['client_id', 'redirect_uri', 'response_type', 'state', 'code_challenge', 'code_challenge_method', 'scope', 'resource'];
const request = Object.fromEntries(oauthKeys.filter(k => params.has(k)).map(k => [k, params.get(k)]));
const isConsent = params.has('client_id');
let session;
let busy = false;
const message = (text = '', error = false) => { $('message').textContent = text; $('message').classList.toggle('error', error); };
async function api(action, extra = {}) {
  const { data, error } = await supabase.auth.getSession();
  if (error || !data.session) throw new Error('Inicia sesión de nuevo.');
  const response = await fetch('/mcp/oauth/account', { method: 'POST', headers: { Authorization: `Bearer ${data.session.access_token}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ ...request, ...extra, action }) });
  const result = await response.json();
  if (!response.ok) throw new Error(result.error_description || 'No se pudo completar la conexión.');
  return result;
}
const date = value => value ? new Date(value).toLocaleString('es-CO', { timeZone: 'America/Bogota' }) : 'Sin uso todavía';
const node = (tag, text) => { const el = document.createElement(tag); el.textContent = text; return el; };
async function load() {
  message(); $('login').hidden = !!session; $('logout').hidden = !session;
  if (!session) return;
  if (isConsent) {
    const details = await api('inspect');
    $('clientName').textContent = details.client_name; $('userName').textContent = details.user_name;
    $('callback').textContent = details.redirect_uri;
    $('readOnly').checked = !details.scopes.includes('tasks:write');
    $('readOnly').disabled = !details.scopes.includes('tasks:write');
    $('writePermission').hidden = $('readOnly').checked;
    $('consent').hidden = false;
  } else {
    $('manage').hidden = false;
    const data = await api('list'); $('connections').replaceChildren(); $('history').replaceChildren();
    for (const c of data.connections) {
      const row = node('div', ''); row.className = 'connection';
      row.append(node('strong', c.client_name), node('p', `${c.scopes.includes('tasks:write') ? 'Consulta y edición' : 'Solo consulta'} · Último uso: ${date(c.last_used_at)}`));
      if (!c.revoked_at && new Date(c.expires_at) > new Date()) {
        const button = node('button', 'Desconectar'); button.className = 'secondary';
        button.addEventListener('click', () => run(async () => { await api('revoke', { connection_id: c.id }); await load(); message('Conexión retirada. El asistente ya no puede usarla.'); }));
        row.append(button);
      } else row.append(node('p', c.revoked_at ? 'Desconectada' : 'Vencida'));
      $('connections').append(row);
    }
    if (!data.connections.length) $('connections').append(node('p', 'Todavía no has conectado un asistente.'));
    for (const h of data.history) {
      const row = node('div', `${h.action === 'crear_tarea' ? 'Creó' : 'Actualizó'}: ${h.title} · ${date(h.created_at)}`); row.className = 'history-item'; $('history').append(row);
    }
    if (!data.history.length) $('history').append(node('p', 'Los cambios aparecerán aquí cuando uses la conexión.'));
  }
}
async function run(fn) {
  if (busy) return; busy = true; document.querySelectorAll('button').forEach(b => { b.disabled = true; });
  try { message(); await fn(); } catch (e) { message(e.message, true); }
  finally { busy = false; document.querySelectorAll('button').forEach(b => { b.disabled = false; }); }
}
$('loginForm').addEventListener('submit', e => { e.preventDefault(); run(async () => {
  const { data, error } = await supabase.auth.signInWithPassword({ email: $('email').value.trim(), password: $('password').value });
  $('password').value = ''; if (error) throw new Error('No pudimos iniciar sesión. Revisa tu correo y contraseña.');
  session = data.session; await load();
}); });
$('readOnly').addEventListener('change', () => { $('writePermission').hidden = $('readOnly').checked; });
for (const action of ['approve', 'deny']) $(action).addEventListener('click', () => run(async () => {
  const scope = $('readOnly').checked ? 'tasks:read' : 'tasks:read tasks:write';
  const result = await api(action, { scope }); location.assign(result.redirect_url);
}));
$('copy').addEventListener('click', () => run(async () => { await navigator.clipboard.writeText('https://www.nexaorigin.com/mcp'); message('Dirección copiada.'); }));
$('logout').addEventListener('click', () => run(async () => { await supabase.auth.signOut(); session = null; $('consent').hidden = true; $('manage').hidden = true; await load(); }));
await run(async () => {
  if (!supabase) throw new Error('No se pudo conectar con Nexa. Recarga la página.');
  const { data, error } = await supabase.auth.getSession(); if (error) throw error;
  session = data.session; await load();
});
