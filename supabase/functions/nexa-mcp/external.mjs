// External providers use only the account resolved by the authenticated gateway.
// Models never supply a token owner, arbitrary API URL or credential.
const fail=(message,status=400)=>{throw Object.assign(new Error(message),{status});};
const driveId=id=>{if(!/^[A-Za-z0-9_-]{1,200}$/.test(id||''))fail('Identificador de carpeta no válido.');return id;};
const qescape=value=>String(value).replaceAll('\\','\\\\').replaceAll("'","\\'");
const times=(from,to)=>{const f=Date.parse(from),t=Date.parse(to);if(!Number.isFinite(f)||!Number.isFinite(t)||t<=f||t-f>120*86400000)fail('Elige un intervalo de hasta 120 días.');};
export const eventView=e=>({id:e.id,title:e.summary||'(Sin título)',description:e.description||'',start_date:e.start?.dateTime||e.start?.date,end_date:e.end?.dateTime||e.end?.date,all_day:!!e.start?.date,etag:e.etag,status:e.status,location:e.location||'',html_link:e.htmlLink||'',attendees:(e.attendees||[]).map(a=>({email:a.email,responseStatus:a.responseStatus})),audience:e.extendedProperties?.private?.nexaAudience==='team'?'team':'private',reminders:e.reminders||{},transparency:e.transparency||'opaque'});
export function eventPatch(event,existing,owner,operation) {
  const body={};
  for(const [input,google]of[['title','summary'],['description','description'],['location','location']])if(event[input]!==undefined)body[google]=event[input];
  if(!existing&&!String(event.title||'').trim())fail('Indica el título del evento.');
  if(event.start_date)body.start={dateTime:event.start_date,timeZone:'America/Bogota'};
  if(event.end_date)body.end={dateTime:event.end_date,timeZone:'America/Bogota'};
  const start=body.start||existing?.start,end=body.end||existing?.end;
  if(!start||!end||Date.parse(end.dateTime||end.date)<=Date.parse(start.dateTime||start.date))fail('Revisa las horas del evento.');
  if(event.meeting_url!==undefined)body.description=`${event.description??existing?.description??''}\n${event.meeting_url}`.trim();
  if(event.attendees!==undefined)body.attendees=event.attendees.map(email=>({email}));
  if(event.reminders!==undefined)body.reminders={useDefault:false,overrides:event.reminders};
  if(!existing||event.audience!==undefined){
    const previous=existing?.extendedProperties?.private||{};
    if(previous.nexaOwner&&previous.nexaOwner!==owner)fail('Solo quien compartió este evento puede cambiar su visibilidad en Nexa.',403);
    body.extendedProperties={...(existing?.extendedProperties||{}),private:{...previous,nexaOwner:owner,nexaAudience:event.audience||'private',nexaMcpOperation:operation}};
  }
  return body;
}
export function createExternalAdapter({db,authInvite,googleClientId,googleClientSecret,fetcher=fetch}) {
  async function request(token,base,route,{method='GET',query={},body,etag}={}) {
    const url=new URL(route,base);for(const[k,v]of Object.entries(query))if(v!==undefined&&v!==null)url.searchParams.set(k,String(v));
    const response=await fetcher(url,{method,signal:AbortSignal.timeout(20000),headers:{Authorization:`Bearer ${token}`,...(body?{'Content-Type':'application/json'}:{}),...(etag?{'If-Match':etag}:{})},...(body?{body:JSON.stringify(body)}:{})});
    const data=await response.json().catch(()=>({}));
    if(!response.ok)fail(response.status===412?'El evento cambió en Google. Consúltalo antes de editar.':response.status===401?'Vuelve a conectar tu cuenta de Google desde Nexa.':response.status===403?'Google no permite esta operación. Revisa los permisos de la cuenta conectada.':response.status===409?'El registro externo ya existe. Consulta su estado antes de repetir.':`Google no pudo completar la operación (${response.status}).`,response.status);
    return data;
  }
  async function connection(user,kind,write=false){
    const rows=await db(`google_drive_connections?user_id=eq.${encodeURIComponent(user)}&select=*`);const row=rows[0];
    if(!row)fail('Conecta tu cuenta de Google desde Nexa → Conectar mi asistente.');
    const scopes=new Set(String(row.scopes||'').split(' '));
    const permitted=kind==='calendar'?[...scopes].some(s=>s==='https://www.googleapis.com/auth/calendar'||(write?s==='https://www.googleapis.com/auth/calendar.events':s.includes('/auth/calendar.events'))):
      write?[...scopes].some(s=>['https://www.googleapis.com/auth/drive','https://www.googleapis.com/auth/drive.file'].includes(s)):[...scopes].some(s=>s.includes('/auth/drive'));
    if(!permitted)fail(kind==='calendar'?'Autoriza Google Calendar desde Nexa → Conectar mi asistente.':'Autoriza escritura en Google Drive desde Nexa → Conectar mi asistente.');
    if(row.access_token&&Date.parse(row.token_expires_at)>Date.now()+60000)return row.access_token;
    if(!googleClientId||!googleClientSecret)fail('La configuración de Google necesita revisión del administrador.',503);
    const response=await fetcher('https://oauth2.googleapis.com/token',{method:'POST',signal:AbortSignal.timeout(15000),headers:{'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({client_id:googleClientId,client_secret:googleClientSecret,refresh_token:row.refresh_token,grant_type:'refresh_token'})});
    const refreshed=await response.json();if(!response.ok||!refreshed.access_token)fail('Google requiere que vuelvas a conectar tu cuenta.',401);
    await db(`google_drive_connections?user_id=eq.${encodeURIComponent(user)}`,{method:'PATCH',body:{access_token:refreshed.access_token,token_expires_at:new Date(Date.now()+(refreshed.expires_in||3600)*1000).toISOString(),...(refreshed.refresh_token?{refresh_token:refreshed.refresh_token}:{}),...(refreshed.scope?{scopes:refreshed.scope}:{})}});
    return refreshed.access_token;
  }
  return async function run(job){
    const{tool,input:a,user_id:user,context}=job;
    if(['crear_cliente','invitar_colaborador'].includes(tool)){
      const result=await authInvite(context.email,{full_name:a.name,role:'client'});
      if(!result.id)fail('La invitación no devolvió una identidad verificable.',502);
      return{user_id:result.id};
    }
    if(tool==='conexiones_google'){
      const rows=await db(`google_drive_connections?user_id=eq.${encodeURIComponent(user)}&select=google_email,scopes`);const row=rows[0];const scopes=String(row?.scopes||'');
      return{connected:!!row,email:row?.google_email||null,calendar:scopes.includes('/auth/calendar'),drive:scopes.includes('/auth/drive'),drive_write:scopes.split(' ').some(s=>['https://www.googleapis.com/auth/drive','https://www.googleapis.com/auth/drive.file'].includes(s)),connection_url:'https://www.nexaorigin.com/conectar-ia.html'};
    }
    if(tool.endsWith('_drive')){
      const token=await connection(user,'drive',tool==='crear_carpeta_drive');
      const base='https://www.googleapis.com/drive/v3/';const root=driveId(context.root_folder),folder=driveId(a.folder_id||root);
      let current=folder;let authorized=false;
      for(let depth=0;depth<25;depth++){
        const data=await request(token,base,`files/${current}`,{query:{fields:'id,mimeType,parents,trashed',supportsAllDrives:'true'}});
        if(data.trashed||data.mimeType!=='application/vnd.google-apps.folder')fail('La carpeta no está disponible.',403);
        if(current===root){authorized=true;break;}if(!data.parents?.length)break;current=driveId(data.parents[0]);
      }
      if(!authorized)fail('La carpeta está fuera del proyecto autorizado.',403);
      if(tool==='buscar_archivos_drive'){
        const query=`'${qescape(folder)}' in parents and trashed = false${a.search?` and name contains '${qescape(a.search)}'`:''}`;
        const result=await request(token,base,'files',{query:{q:query,pageSize:50,fields:'nextPageToken,files(id,name,mimeType,webViewLink,modifiedTime,size)',supportsAllDrives:'true',includeItemsFromAllDrives:'true',pageToken:a.page_token}});
        return{items:result.files||[],next_page_token:result.nextPageToken||null};
      }
      const operation=a.operation_id;
      const result=await request(token,base,'files',{query:{q:`'${qescape(folder)}' in parents and trashed = false and appProperties has { key='nexaMcpOperation' and value='${operation}' }`,fields:'files(id,name,webViewLink,mimeType)'}});
      if(result.files?.length){if(result.files[0].name!==a.name)fail('La operación ya creó otra carpeta.',409);return result.files[0];}
      return request(token,base,'files',{method:'POST',query:{fields:'id,name,webViewLink,mimeType',supportsAllDrives:'true'},body:{name:a.name,mimeType:'application/vnd.google-apps.folder',parents:[folder],appProperties:{nexaMcpOperation:operation}}});
    }
    const token=await connection(user,'calendar',tool.startsWith('crear_')||tool.startsWith('actualizar_'));
    const base='https://www.googleapis.com/calendar/v3/';
    if(tool==='listar_calendarios_google'){
      const calendars=[];let page;
      do{const result=await request(token,base,'users/me/calendarList',{query:{maxResults:250,pageToken:page}});calendars.push(...(result.items||[]).map(c=>({id:c.id,name:c.summaryOverride||c.summary,writable:['owner','writer'].includes(c.accessRole),primary:!!c.primary})));page=result.nextPageToken;}while(page);
      return{items:calendars};
    }
    const calendar=encodeURIComponent(a.calendar_id),events=`calendars/${calendar}/events`;
    if(['buscar_eventos_google','consultar_disponibilidad_google'].includes(tool)){
      times(a.from,a.to);const items=[];let page=a.page_token;let rounds=0;
      do{const result=await request(token,base,events,{query:{timeMin:a.from,timeMax:a.to,singleEvents:true,orderBy:'startTime',maxResults:tool==='buscar_eventos_google'?100:2500,pageToken:page}});
        items.push(...(result.items||[]).filter(e=>e.status!=='cancelled'));page=result.nextPageToken;rounds++;
        if(tool==='buscar_eventos_google')return{items:items.map(eventView),next_page_token:page||null};
      }while(page&&rounds<5);
      if(page)fail('Demasiados eventos para calcular disponibilidad. Reduce el intervalo.');
      return{busy:items.filter(e=>e.transparency!=='transparent').map(e=>({from:e.start?.dateTime||e.start?.date,to:e.end?.dateTime||e.end?.date})),complete:true,time_zone:'America/Bogota'};
    }
    if(tool==='obtener_evento_google')return eventView(await request(token,base,`${events}/${encodeURIComponent(a.event_id)}`));
    const calendarInfo=await request(token,base,`users/me/calendarList/${calendar}`);
    if(!['owner','writer'].includes(calendarInfo.accessRole))fail('Este calendario es de solo consulta.',403);
    if(tool==='crear_evento_google'){
      const eventId=`a${a.operation_id.replaceAll('-','')}`;const body=eventPatch(a.event,null,user,a.operation_id);
      try{return eventView(await request(token,base,events,{method:'POST',query:{sendUpdates:'all'},body:{...body,id:eventId}}));}
      catch(e){if(e.status!==409)throw e;const existing=await request(token,base,`${events}/${eventId}`);if(existing.extendedProperties?.private?.nexaMcpOperation!==a.operation_id)throw e;return eventView(existing);}
    }
    if(tool==='actualizar_evento_google'){
      const route=`${events}/${encodeURIComponent(a.event_id)}`;const existing=await request(token,base,route);
      if(!a.etag||a.etag!==existing.etag)fail('El evento cambió en Google. Consúltalo antes de editar.',412);
      const body=eventPatch(a.event,existing,user,a.operation_id);
      return eventView(await request(token,base,route,{method:'PATCH',query:{sendUpdates:'all'},body,etag:a.etag}));
    }
    fail('Operación externa no disponible.');
  };
}
