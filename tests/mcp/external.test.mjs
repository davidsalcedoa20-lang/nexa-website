import test from 'node:test';
import assert from 'node:assert/strict';
import { createExternalAdapter,eventPatch } from '../../supabase/functions/nexa-mcp/external.mjs';
import { MODULE_TOOLS,ALL_SCOPES } from '../../supabase/functions/nexa-mcp/modules.mjs';
import { createHandler,validateInput,RESOURCE,TOOLS } from '../../supabase/functions/nexa-mcp/handler.mjs';
import fs from 'node:fs';
const user=crypto.randomUUID(),operation=crypto.randomUUID();
const connection={access_token:'provider-token',token_expires_at:'2099-01-01',scopes:'https://www.googleapis.com/auth/calendar https://www.googleapis.com/auth/drive',google_email:'mock@example.invalid'};
const response=data=>new Response(JSON.stringify(data),{headers:{'Content-Type':'application/json'}});
const job=(tool,input={},context={})=>({tool,input,user_id:user,context});
const make=fetcher=>createExternalAdapter({db:async()=>[connection],authInvite:async()=>({id:crypto.randomUUID()}),fetcher});
test('module manifest exactly matches the database catalog',()=>{
 const migration=fs.readdirSync(new URL('../../supabase/migrations/',import.meta.url)).find(n=>n.endsWith('_nexa_mcp_hub_modules.sql'));
 const sql=fs.readFileSync(new URL(`../../supabase/migrations/${migration}`,import.meta.url),'utf8');
 const catalog=[...sql.matchAll(/\('([a-z_]+)','(?:projects|clients|calendar|team|documents|finance|reports|users)',(?:true|false)(?:,(?:true|false))?\)/g)].map(m=>m[1]);
 assert.deepEqual(catalog.sort(),MODULE_TOOLS.map(t=>t.name).sort());
 assert.equal(new Set(TOOLS.map(t=>t.name)).size,TOOLS.length);
 for(const tool of MODULE_TOOLS)assert.ok(tool.securitySchemes[0].scopes.every(s=>ALL_SCOPES.includes(s)));
});
test('module permission enforcement prevents old task scopes accessing finances',async()=>{
 const handler=createHandler({rpc:async action=>action==='authenticate'?{id:'test',scopes:['tasks:read']}:{},browserUser:async()=>null});
 const req=method=>new Request('https://www.nexaorigin.com/mcp',{method:'POST',headers:{Authorization:`Bearer ${'a'.repeat(64)}`,'Content-Type':'application/json'},body:JSON.stringify({jsonrpc:'2.0',id:1,...method})});
 const list=await(await handler(req({method:'tools/list'}))).json();assert.ok(list.result.tools.every(t=>!MODULE_TOOLS.some(m=>m.name===t.name)));
 const result=await(await handler(req({method:'tools/call',params:{name:'consultar_finanzas',arguments:{book_id:crypto.randomUUID()}}}))).json();assert.equal(result.result.isError,true);
});
test('finance schema rejects unrelated fields, invalid values and unexpected arrays',()=>{
 const schema=MODULE_TOOLS.find(t=>t.name==='registrar_finanzas_personales').inputSchema;
 const data={book_id:crypto.randomUUID(),operation_id:operation,action:'payment',data:{account_id:crypto.randomUUID(),debt_id:crypto.randomUUID(),principal_amount:250,interest_amount:10,concept:'Payment'}};
 assert.doesNotThrow(()=>validateInput(schema,data));assert.throws(()=>validateInput(schema,{...data,data:{...data.data,user_id:crypto.randomUUID()}}));
 assert.throws(()=>validateInput(schema,{...data,data:{...data.data,principal_amount:Infinity}}));
});
test('calendar edits preserve attachments, visibility, guests and reminders unless changed',()=>{
 const existing={start:{dateTime:'2026-12-10T10:00:00-05:00'},end:{dateTime:'2026-12-10T11:00:00-05:00'},attendees:[{email:'keep@example.invalid'}],extendedProperties:{private:{nexaOwner:user,nexaAudience:'team',nexaImages:'["image"]',custom:'keep'}}};
 const patch=eventPatch({title:'New'},existing,user,operation);
 assert.equal(patch.summary,'New');assert.equal(patch.attendees,undefined);assert.equal(patch.extendedProperties,undefined);
 const visibility=eventPatch({audience:'private'},existing,user,operation);
 assert.equal(visibility.extendedProperties.private.nexaImages,'["image"]');assert.equal(visibility.extendedProperties.private.custom,'keep');
 assert.throws(()=>eventPatch({audience:'private'},existing,crypto.randomUUID(),operation));
});
test('google event creation uses deterministic ID and Google notifications for invited guests',async()=>{
 let created;
 const run=make(async(url,options)=>{
  assert.equal(options.headers.Authorization,'Bearer provider-token');
  if(options.method==='POST'){created=JSON.parse(options.body);assert.equal(new URL(url).searchParams.get('sendUpdates'),'all');return response({...created,etag:'version',htmlLink:'https://calendar.google.com/mock'});}
  return response({accessRole:'owner'});
 });
 const result=await run(job('crear_evento_google',{operation_id:operation,calendar_id:'primary',event:{title:'Mock meeting',start_date:'2026-12-10T10:00:00-05:00',end_date:'2026-12-10T11:00:00-05:00',attendees:['guest@example.invalid']}}));
 assert.equal(created.id,`a${operation.replaceAll('-','')}`);assert.equal(result.attendees[0].email,'guest@example.invalid');
});
test('google conflict rejects an outdated etag before issuing any write',async()=>{
 let wrote=false;const run=make(async(url,options)=>{if(options.method!=='GET')wrote=true;return response(new URL(url).pathname.includes('calendarList')?{accessRole:'owner'}:{etag:'new-version'});});
 await assert.rejects(()=>run(job('actualizar_evento_google',{operation_id:operation,calendar_id:'primary',event_id:'event',etag:'old-version',event:{title:'Change'}})),/cambió/);assert.equal(wrote,false);
});
test('Drive refuses folders outside the linked project and never creates one',async()=>{
 let wrote=false;const run=make(async(url,options)=>{if(options.method!=='GET')wrote=true;return response({id:'outside',mimeType:'application/vnd.google-apps.folder',parents:[]});});
 await assert.rejects(()=>run(job('crear_carpeta_drive',{operation_id:operation,folder_id:'outside',name:'Mock'},{root_folder:'projectroot'})),/fuera del proyecto/);assert.equal(wrote,false);
});
test('Drive reads stay in project folder and creation retries find the existing operation',async()=>{
 let wrote=false;const run=make(async(url,options)=>{
  if(options.method!=='GET')wrote=true;
  if(new URL(url).pathname.endsWith('/files/projectroot'))return response({mimeType:'application/vnd.google-apps.folder',parents:[]});
  assert.match(new URL(url).searchParams.get('q'),/nexaMcpOperation/);return response({files:[{id:'existing',name:'Mock',webViewLink:'https://drive.google.com/mock'}]});
 });
 const r=await run(job('crear_carpeta_drive',{operation_id:operation,name:'Mock'},{root_folder:'projectroot'}));assert.equal(r.id,'existing');assert.equal(wrote,false);
});
test('read-only Google grant blocks folder creation before external calls',async()=>{
 let called=false;const run=createExternalAdapter({db:async()=>[{...connection,scopes:'https://www.googleapis.com/auth/drive.readonly'}],fetcher:async()=>{called=true;return response({});}});
 await assert.rejects(()=>run(job('crear_carpeta_drive',{operation_id:operation,name:'Mock'},{root_folder:'projectroot'})),/escritura/);assert.equal(called,false);
});
test('invitations invoke only the fixed provider operation and return no credentials',async()=>{
 let invited=false;const target=crypto.randomUUID();const run=createExternalAdapter({db:async()=>[],authInvite:async(email,data)=>{invited=true;assert.equal(email,'mock@example.invalid');assert.equal(data.role,'client');return{id:target,access_token:'must-not-return'};}});
 const result=await run(job('invitar_colaborador',{name:'Mock'},{email:'mock@example.invalid',role:'admin'}));assert.equal(invited,true);assert.deepEqual(result,{user_id:target});
});
test('provider uncertainty records the pending operation instead of silently retrying',async()=>{
 const calls=[];const handler=createHandler({browserUser:async()=>null,externalRun:async()=>{throw Error('Provider timeout');},rpc:async(action,args)=>{
 calls.push(action);if(action==='authenticate')return{id:'s',scopes:['tasks:read','calendar:read','calendar:write']};if(action==='tool')return{_external:true,context:{job_id:'job'}};return{};
 }});
 const result=await(await handler(new Request('https://www.nexaorigin.com/mcp',{method:'POST',headers:{Authorization:`Bearer ${'a'.repeat(64)}`,'Content-Type':'application/json'},body:JSON.stringify({jsonrpc:'2.0',id:1,method:'tools/call',params:{name:'crear_evento_google',arguments:{operation_id:operation,calendar_id:'primary',event:{title:'Mock',start_date:'2026-12-10T10:00:00-05:00',end_date:'2026-12-10T11:00:00-05:00'}}}})}))).json();
 assert.equal(result.result.isError,true);assert.ok(calls.includes('external_uncertain'));assert.ok(!calls.includes('external_complete'));
});
