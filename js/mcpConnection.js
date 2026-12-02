import { supabase } from './supabase.js';
const $ = id => document.getElementById(id);
const params = new URLSearchParams(location.search);
const oauthKeys = ['client_id', 'redirect_uri', 'response_type', 'state', 'code_challenge', 'code_challenge_method', 'scope', 'resource'];
const request = Object.fromEntries(oauthKeys.filter(k => params.has(k)).map(k => [k, params.get(k)]));
const isConsent = params.has('client_id');
const moduleLabels={tasks:'Tareas',projects:'Proyectos',clients:'Clientes',calendar:'Calendario',team:'Equipo',documents:'Documentos y Drive',finance:'Finanzas',reports:'Informes',users:'Usuarios y permisos'};
let session;
let busy = false;
let requestedScopes = [];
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
    const previousScopes=(details.previous_scopes||[]).filter(scope=>details.scopes.includes(scope));
    const canRequestWrites=details.scopes.some(s=>s.endsWith(':write'));
    $('readOnly').checked = !canRequestWrites || (previousScopes.length>0 && !previousScopes.some(s=>s.endsWith(':write')));
    $('readOnly').disabled = !canRequestWrites;
    $('writePermission').hidden = $('readOnly').checked || !details.scopes.includes('tasks:write');
    requestedScopes = details.scopes;
    $('scopeOptions').replaceChildren();
    for (const module of details.modules || []) {
      if (module.id === 'tasks') continue;
      const row = node('div',''); row.className = 'scope-row'; row.append(node('strong',module.label));
      for (const [mode,label] of [['read','Consultar'],['write','Modificar']]) {
        const scope = `${module.id}:${mode}`; if (!requestedScopes.includes(scope)) continue;
        const wrapper=node('label',''); wrapper.className='check'; const input=document.createElement('input'); input.type='checkbox'; input.dataset.scope=scope;
        input.checked=previousScopes.includes(scope);
        input.disabled=mode==='write'&&$('readOnly').checked;
        input.addEventListener('change',()=>{
          if(mode==='write'&&input.checked) row.querySelector('[data-scope$=":read"]').checked=true;
          if(mode==='read'&&!input.checked){const w=row.querySelector('[data-scope$=":write"]');if(w)w.checked=false;}
        });
        wrapper.append(input,node('span',label));row.append(wrapper);
      }
      $('scopeOptions').append(row);
    }
    $('moduleScopes').hidden=!$('scopeOptions').children.length;
    if(previousScopes.length)message('Esta aplicación ya tiene una conexión activa. Mostramos los permisos guardados de tu última autorización. Puedes revisarlos antes de autorizar otra vez.');
    $('consent').hidden = false;
  } else {
    $('manage').hidden = false;
    const data = await api('list'); $('connections').replaceChildren(); $('history').replaceChildren();
    for (const c of data.connections) {
      const row = node('div', ''); row.className = 'connection';
      row.append(node('strong', c.client_name), node('p', `${c.scopes.some(s=>s.endsWith(':write')) ? 'Consulta y edición' : 'Solo consulta'} · Creada: ${date(c.created_at)} · Último uso: ${date(c.last_used_at)}`));
      row.append(node('p',`Módulos activos: ${[...new Set(c.scopes.map(s=>s.split(':')[0]))].map(id=>`${moduleLabels[id]||id} (${c.scopes.includes(`${id}:write`)?'consultar y modificar':'consultar'})`).join(' · ')}`));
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
    for(const h of data.module_history||[]){const row=node('div',`${h.action.replaceAll('_',' ')} · ${date(h.created_at)}`);row.className='history-item';$('history').append(row);}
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
$('readOnly').addEventListener('change', () => { $('writePermission').hidden = $('readOnly').checked || !requestedScopes.includes('tasks:write'); document.querySelectorAll('[data-scope$=":write"]').forEach(i=>{i.disabled=$('readOnly').checked;}); });
for (const action of ['approve', 'deny']) $(action).addEventListener('click', () => run(async () => {
  const selected = ['tasks:read'];
  if(!$('readOnly').checked&&requestedScopes.includes('tasks:write'))selected.push('tasks:write');
  document.querySelectorAll('[data-scope]').forEach(i=>{if(i.checked&&!i.disabled)selected.push(i.dataset.scope);});
  const scope = selected.join(' ');
  const result = await api(action, { scope }); location.assign(result.redirect_url);
}));
$('copy').addEventListener('click', () => run(async () => { await navigator.clipboard.writeText('https://www.nexaorigin.com/mcp'); message('Dirección copiada.'); }));
for(const [id,integration]of[['googleCalendar','calendar'],['googleDrive','drive-write']])$(id).addEventListener('click',()=>run(async()=>{
  const{data,error}=await supabase.functions.invoke('google-drive',{body:{action:'getAuthUrl',integration,returnUrl:'/conectar-ia.html'}});
  if(error||data?.error||!data?.url)throw new Error(data?.error||'No se pudo iniciar la conexión de Google.');
  const target=new URL(data.url);if(target.origin!=='https://accounts.google.com')throw new Error('Respuesta de autorización no válida.');
  location.assign(target.href);
}));
$('logout').addEventListener('click', () => run(async () => { await supabase.auth.signOut(); session = null; $('consent').hidden = true; $('manage').hidden = true; await load(); }));
await run(async () => {
  if (!supabase) throw new Error('No se pudo conectar con Nexa. Recarga la página.');
  const { data, error } = await supabase.auth.getSession(); if (error) throw error;
  session = data.session; await load();
});
