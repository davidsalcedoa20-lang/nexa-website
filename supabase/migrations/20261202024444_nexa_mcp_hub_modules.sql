-- Granular consent: existing connections retain exactly their original scopes.
create table nexa_mcp_private.module_audit (
 id uuid primary key default gen_random_uuid(), connection_id uuid not null references nexa_mcp_private.connections(id) on delete cascade,
 user_id uuid not null references public.profiles(id) on delete cascade, operation_id uuid not null,
 tool text not null, input jsonb not null, result jsonb not null, created_at timestamptz not null default now(), unique(connection_id,operation_id)
);
create table nexa_mcp_private.external_jobs (
 id uuid primary key default gen_random_uuid(), connection_id uuid not null references nexa_mcp_private.connections(id) on delete cascade,
 user_id uuid not null references public.profiles(id) on delete cascade, operation_id uuid not null,
 tool text not null,input jsonb not null,status text not null default 'running' check(status in ('running','completed','uncertain')),
 result jsonb, created_at timestamptz not null default now(), unique(connection_id,operation_id)
);
alter table nexa_mcp_private.module_audit enable row level security;
alter table nexa_mcp_private.external_jobs enable row level security;
create unique index external_invitation_email_once on nexa_mcp_private.external_jobs(lower(input->>'email'))where tool in('crear_cliente','invitar_colaborador')and status in('running','uncertain');
create index on nexa_mcp_private.module_audit(user_id,created_at desc);

-- Adapt only the scope allowlist of the original authorization-code issuer.
do $$ declare d text:=pg_get_functiondef('nexa_mcp_private.gateway(text,jsonb)'::regprocedure); begin
 if position($s$requested_scopes <@ array['tasks:read','tasks:write']$s$ in d)=0 then raise exception 'Scope rule changed unexpectedly'; end if;
 execute replace(d,$s$requested_scopes <@ array['tasks:read','tasks:write']$s$,
 $s$requested_scopes <@ array['tasks:read','tasks:write','projects:read','projects:write','clients:read','clients:write','calendar:read','calendar:write','team:read','team:write','documents:read','documents:write','finance:read','finance:write','reports:read','users:read','users:write']$s$);
end $$;

create function nexa_mcp_private.assert_project(p_id uuid,p_write boolean default false) returns void
language plpgsql set search_path='' as $$ begin
 if p_id is null or not exists(select 1 from public.projects where id=p_id) or not coalesce((public.is_admin() and public.can_access_project(p_id)) or (not p_write and public.is_own_project(p_id)),false)
 then raise exception 'Proyecto no autorizado.' using errcode='42501'; end if;
end $$;
create function nexa_mcp_private.assert_version(p_row jsonb,p_expected text) returns void
language plpgsql set search_path='' as $$ begin
 if p_expected is null or (p_row->>'updated_at')::timestamptz is distinct from p_expected::timestamptz then raise exception 'El registro cambió. Consúltalo nuevamente antes de editar.' using errcode='22023'; end if;
end $$;

create function nexa_mcp_private.projects_tool(p_tool text,a jsonb) returns jsonb
language plpgsql set search_path='' as $$
declare u uuid:=auth.uid(); v jsonb; b jsonb; pid uuid; wid uuid; phase uuid; patch jsonb:=a->'patch'; title_value text;
begin
 if p_tool='buscar_clientes' then
   if not public.is_admin() then raise exception 'Solo el equipo administrativo puede consultar clientes.' using errcode='42501'; end if;
   return (select jsonb_build_object('items',coalesce(jsonb_agg(x),'[]'::jsonb)) from (
    select jsonb_build_object('id',w.id,'company',w.name,'contact',p.full_name,'email',p.email,'phone',p.phone,'city',w.city,'notes',w.notes,'status',w.status,'updated_at',w.updated_at) x
    from public.workspaces w join public.profiles p on p.id=w.client_id where (public.is_owner() or w.created_by=u or exists(select 1 from public.projects pr where pr.workspace_id=w.id and public.can_access_project(pr.id)))
     and (coalesce(a->>'search','')='' or w.name ilike '%'||(a->>'search')||'%' or p.full_name ilike '%'||(a->>'search')||'%') order by w.name limit 50 offset coalesce((a->>'offset')::int,0)
   ) q);
 elsif p_tool='actualizar_cliente' then
   wid:=(a->>'workspace_id')::uuid;
   select to_jsonb(w) into b from public.workspaces w where w.id=wid for update;
   if b is null or not public.is_admin() or not(public.is_owner() or (b->>'created_by')::uuid=u) then raise exception 'No puedes modificar este cliente.' using errcode='42501'; end if;
   perform nexa_mcp_private.assert_version(b,a->>'expected_updated_at');
   if patch is null or exists(select 1 from jsonb_object_keys(patch) k where k not in ('name','city','notes','status')) then raise exception 'Campos de cliente no válidos.' using errcode='22023'; end if;
   update public.workspaces set name=case when patch?'name' then nullif(trim(patch->>'name'),'') else name end,city=case when patch?'city' then patch->>'city' else city end,
    notes=case when patch?'notes' then patch->>'notes' else notes end,status=case when patch?'status' then (patch->>'status')::public.workspace_status else status end where id=wid returning to_jsonb(workspaces.*) into v;
   return v;
 elsif p_tool='crear_proyecto' then
   if not public.is_admin() then raise exception 'Solo administradores pueden crear proyectos.' using errcode='42501'; end if;
   wid:=(a->>'workspace_id')::uuid;
   if not exists(select 1 from public.workspaces w where id=wid and (public.is_owner() or created_by=u or exists(select 1 from public.projects p where p.workspace_id=w.id and public.can_access_project(p.id)))) then raise exception 'Cliente no autorizado.' using errcode='42501'; end if;
   if a->>'responsible_id' is not null and not exists(select 1 from public.profiles where id=(a->>'responsible_id')::uuid and role in ('admin','owner') and is_active) then raise exception 'Responsable no disponible.' using errcode='22023'; end if;
   title_value:=nullif(trim(a->>'name'),''); if title_value is null then raise exception 'Indica el nombre del proyecto.' using errcode='22023'; end if;
   if (a->>'end_date')::date < (a->>'start_date')::date then raise exception 'Fechas de proyecto no válidas.' using errcode='22023'; end if;
   pid:=public.create_project_with_template(wid,title_value,(a->>'project_type_id')::uuid,a->>'description',null,(a->>'start_date')::date,(a->>'end_date')::date,null,null,(a->>'responsible_id')::uuid,u);
   return (select to_jsonb(p) from public.projects p where id=pid);
 elsif p_tool='tipos_de_proyecto' then
   return (select jsonb_build_object('items',coalesce(jsonb_agg(jsonb_build_object('id',id,'name',name)),'[]'::jsonb)) from public.project_types where is_active);
 end if;
 pid:=(a->>'project_id')::uuid; perform nexa_mcp_private.assert_project(pid,p_tool in('actualizar_proyecto','crear_seccion_proyecto'));
 if p_tool='crear_seccion_proyecto'then
   perform 1 from public.projects where id=pid for update;
   phase:=(a->>'phase_id')::uuid;
   if phase is not null and not exists(select 1 from public.project_phases where id=phase and project_id=pid)then raise exception 'El bloque no pertenece al proyecto.'using errcode='22023';end if;
   if nullif(trim(a->>'name'),'')is null then raise exception 'Indica el nombre de la sección.'using errcode='22023';end if;
   if phase is null then insert into public.project_phases(project_id,name,order_index)values(pid,coalesce(nullif(trim(a->>'phase_name'),''),'Trabajo'),(select coalesce(max(order_index),-1)+1 from public.project_phases where project_id=pid))returning id into phase;end if;
   insert into public.project_sections(phase_id,name,order_index)values(phase,a->>'name',(select coalesce(max(order_index),-1)+1 from public.project_sections where phase_id=phase))returning to_jsonb(project_sections.*)into v;return v;
 end if;
 select to_jsonb(p) into b from public.projects p where id=pid for update;
 if p_tool='obtener_proyecto' then return b||jsonb_build_object('phases',(select coalesce(jsonb_agg(jsonb_build_object('id',ph.id,'name',ph.name,'sections',(select coalesce(jsonb_agg(jsonb_build_object('id',s.id,'name',s.name)),'[]'::jsonb) from public.project_sections s where s.phase_id=ph.id))),'[]'::jsonb) from public.project_phases ph where ph.project_id=pid)); end if;
 if p_tool<>'actualizar_proyecto' then raise exception 'Herramienta no válida.' using errcode='22023'; end if;
 perform nexa_mcp_private.assert_version(b,a->>'expected_updated_at');
 if patch is null or exists(select 1 from jsonb_object_keys(patch) k where k not in ('name','description','status','start_date','end_date','responsible_id','archived')) then raise exception 'Campo de proyecto no permitido.' using errcode='22023'; end if;
 if patch?'responsible_id' and patch->>'responsible_id' is not null and not exists(select 1 from public.profiles where id=(patch->>'responsible_id')::uuid and role in ('admin','owner') and is_active) then raise exception 'Responsable no disponible.' using errcode='22023'; end if;
 if coalesce((patch->>'end_date')::date,(b->>'end_date')::date)<coalesce((patch->>'start_date')::date,(b->>'start_date')::date) then raise exception 'Fechas de proyecto no válidas.' using errcode='22023'; end if;
 update public.projects set name=case when patch?'name' then nullif(trim(patch->>'name'),'') else name end,description=case when patch?'description' then patch->>'description' else description end,
 status=case when patch?'status' then (patch->>'status')::public.project_status else status end,start_date=case when patch?'start_date' then (patch->>'start_date')::date else start_date end,
 end_date=case when patch?'end_date' then (patch->>'end_date')::date else end_date end,responsible_id=case when patch?'responsible_id' then (patch->>'responsible_id')::uuid else responsible_id end,
 archived_at=case when patch?'archived' then case when (patch->>'archived')::boolean then now() else null end else archived_at end where id=pid returning to_jsonb(projects.*) into v;
 return v;
end $$;

-- Tool metadata is shared by the database dispatcher and the MCP manifest.
create table nexa_mcp_private.tool_catalog(name text primary key,module text not null,write boolean not null,external boolean not null default false);
alter table nexa_mcp_private.tool_catalog enable row level security;
insert into nexa_mcp_private.tool_catalog(name,module,write) values
 ('buscar_clientes','clients',false),('actualizar_cliente','clients',true),('tipos_de_proyecto','projects',false),('obtener_proyecto','projects',false),('crear_proyecto','projects',true),('actualizar_proyecto','projects',true);

create function nexa_mcp_private.gateway_v2(p_action text,p_args jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare c nexa_mcp_private.connections%rowtype; t nexa_mcp_private.tool_catalog%rowtype; a jsonb:=coalesce(p_args->'input','{}'); v jsonb; previous jsonb; op uuid; j nexa_mcp_private.external_jobs%rowtype; u uuid; inserted_count integer; previous_tool text;
begin
 if p_action='connections' then
   v:=nexa_mcp_private.gateway(p_action,p_args);
   return v||jsonb_build_object('module_history',(select coalesce(jsonb_agg(x),'[]'::jsonb) from(select jsonb_build_object('action',tool,'created_at',created_at,'operation_id',operation_id) x from nexa_mcp_private.module_audit where user_id=(p_args->>'user_id')::uuid order by created_at desc limit 30) h));
 end if;
 if p_action not in ('tool','external_complete','external_uncertain') then return nexa_mcp_private.gateway(p_action,p_args); end if;
 if p_action='tool' and not exists(select 1 from nexa_mcp_private.tool_catalog where name=p_args->>'tool') then return nexa_mcp_private.gateway(p_action,p_args); end if;
 perform nexa_mcp_private.gateway('authenticate',p_args);
 select * into c from nexa_mcp_private.connections where access_hash=p_args->>'token_hash' for update;
 u:=c.user_id;
 perform set_config('request.jwt.claims',jsonb_build_object('sub',u,'role','authenticated')::text,true);
 perform set_config('request.jwt.claim.sub',u::text,true);
 if p_action in ('external_complete','external_uncertain') then
   select * into j from nexa_mcp_private.external_jobs where id=(p_args->>'job_id')::uuid and connection_id=c.id for update;
   if not found or j.status<>'running' then raise exception 'Operación externa no disponible.' using errcode='22023'; end if;
   if p_action='external_uncertain' then update nexa_mcp_private.external_jobs set status='uncertain' where id=j.id; return jsonb_build_object('status','uncertain','operation_id',j.operation_id); end if;
   -- Provider results are supplied only by the service, never the model.
   v:=nexa_mcp_private.external_finish(j.tool,j.input,p_args->'result',u);
   update nexa_mcp_private.external_jobs set status='completed',result=v where id=j.id;
   insert into nexa_mcp_private.module_audit(connection_id,user_id,operation_id,tool,input,result) values(c.id,u,j.operation_id,j.tool,j.input,v);
   return v;
 end if;
 select * into t from nexa_mcp_private.tool_catalog where name=p_args->>'tool';
 if not(t.module||':read'=any(c.scopes)) or (t.write and not(t.module||':write'=any(c.scopes))) then raise exception 'Vuelve a autorizar la conexión y activa los permisos de este módulo.' using errcode='42501'; end if;
 if t.write then
   op:=(a->>'operation_id')::uuid; if op is null then raise exception 'Falta operation_id.' using errcode='22023'; end if;
   select input,result,tool into previous,v,previous_tool from nexa_mcp_private.module_audit where connection_id=c.id and operation_id=op;
   if found then if previous is distinct from a or previous_tool<>t.name then raise exception 'El identificador ya se usó para otra operación.' using errcode='22023'; end if; return v; end if;
 end if;
 if t.external then
   v:=nexa_mcp_private.external_context(t.name,a,u);
   if t.write then
     insert into nexa_mcp_private.external_jobs(connection_id,user_id,operation_id,tool,input) values(c.id,u,op,t.name,a) on conflict(connection_id,operation_id) do nothing;
     get diagnostics inserted_count = row_count;
     select * into j from nexa_mcp_private.external_jobs where connection_id=c.id and operation_id=(a->>'operation_id')::uuid for update;
     if j.input is distinct from a or j.tool<>t.name then raise exception 'Identificador usado para otra operación.' using errcode='22023'; end if;
     if j.status='completed' then return j.result; end if;
     if inserted_count=0 then raise exception 'Operación externa pendiente o de resultado incierto. Revisa su estado antes de repetirla.' using errcode='22023'; end if;
     v:=v||jsonb_build_object('job_id',j.id);
   end if;
   return jsonb_build_object('_external',true,'user_id',u,'tool',t.name,'input',a,'context',v);
 end if;
 case t.module
 when 'projects','clients' then v:=nexa_mcp_private.projects_tool(t.name,a);
 when 'calendar','team','documents' then v:=nexa_mcp_private.collaboration_tool(t.name,a);
 when 'finance','reports' then v:=nexa_mcp_private.finance_tool(t.name,a);
 when 'users' then v:=nexa_mcp_private.users_tool(t.name,a);
 else raise exception 'Módulo no válido.' using errcode='22023'; end case;
 if t.write then insert into nexa_mcp_private.module_audit(connection_id,user_id,operation_id,tool,input,result) values(c.id,u,op,t.name,a,v); end if;
 update nexa_mcp_private.connections set last_used_at=now() where id=c.id;
 return v;
end $$;

revoke all on function nexa_mcp_private.gateway_v2(text,jsonb),nexa_mcp_private.projects_tool(text,jsonb),nexa_mcp_private.assert_project(uuid,boolean),nexa_mcp_private.assert_version(jsonb,text) from public,anon,authenticated;
create or replace function public.nexa_mcp_gateway(p_action text,p_args jsonb) returns jsonb language sql security invoker set search_path='' as $$ select nexa_mcp_private.gateway_v2(p_action,p_args); $$;
grant execute on function nexa_mcp_private.gateway_v2(text,jsonb) to service_role;

create function nexa_mcp_private.collaboration_tool(p_tool text,a jsonb) returns jsonb
language plpgsql set search_path='' as $$
declare u uuid:=auth.uid(); pid uuid; wid uuid; tid uuid; eid uuid; v jsonb; b jsonb; patch jsonb:=a->'patch'; allowed boolean; start_at timestamptz; end_at timestamptz;
begin
 if p_tool='consultar_equipo' then
   return (select jsonb_build_object('items',coalesce(jsonb_agg(x),'[]'::jsonb)) from (
    select jsonb_build_object('id',e.id,'profile_id',e.profile_id,'name',concat_ws(' ',e.first_name,e.last_name),'role',e.role_key,'status',e.status,
     'pending',(select count(*) from public.employee_tasks t join public.employee_projects p on p.id=t.project_id where p.employee_id=e.id and t.status<>'finalizado'),
     'overdue',(select count(*) from public.employee_tasks t join public.employee_projects p on p.id=t.project_id where p.employee_id=e.id and t.status<>'finalizado' and t.delivery_date<(now() at time zone 'America/Bogota')::date)) x
    from public.employees e where public.can_manage_employees() or e.profile_id=u order by e.first_name limit 50 offset coalesce((a->>'offset')::integer,0)
   ) q);
 end if;
 if p_tool in ('listar_comentarios','agregar_comentario','actualizar_entrega') then
   tid:=(a->>'task_id')::uuid;
   if a->>'source'='employee' then
     select to_jsonb(t),p.employee_id into b,eid from public.employee_tasks t join public.employee_projects p on p.id=t.project_id where t.id=tid for update of t;
     allowed:=public.can_manage_employees() or eid=public.current_employee_id();
   else
     select to_jsonb(t),ph.project_id into b,pid from public.project_tasks t join public.project_sections s on s.id=t.section_id join public.project_phases ph on ph.id=s.phase_id where t.id=tid;
     if pid is not null then perform nexa_mcp_private.assert_project(pid); end if;
     allowed:=pid is not null;
   end if;
   if b is null or not coalesce(allowed,false) then raise exception 'Tarea no autorizada.' using errcode='42501'; end if;
   if p_tool='actualizar_entrega' then
     if a->>'source'<>'employee' then raise exception 'Selecciona una entrega del equipo.' using errcode='22023'; end if;
     perform nexa_mcp_private.assert_version(b,a->>'expected_updated_at');
     if patch is null or exists(select 1 from jsonb_object_keys(patch) k where k not in ('editor_notes','checklist')) then raise exception 'Solo se permiten notas y checklist.' using errcode='22023'; end if;
     if patch?'checklist' and (jsonb_typeof(patch->'checklist')<>'array' or jsonb_array_length(patch->'checklist')>100) then raise exception 'Checklist no válido.' using errcode='22023'; end if;
     update public.employee_tasks set editor_notes=case when patch?'editor_notes' then patch->>'editor_notes' else editor_notes end,checklist=case when patch?'checklist' then patch->'checklist' else checklist end where id=tid returning to_jsonb(employee_tasks.*) into v;
     return v;
   end if;
   if p_tool='agregar_comentario' then
     if nullif(trim(a->>'body'),'') is null then raise exception 'Escribe el comentario.' using errcode='22023'; end if;
     if a->>'source'='employee' then insert into public.employee_comments(task_id,author_id,body) values(tid,u,a->>'body') returning to_jsonb(employee_comments.*) into v;
     else insert into public.project_comments(project_id,commentable_type,commentable_id,author_id,body) values(pid,'task',tid,u,a->>'body') returning to_jsonb(project_comments.*) into v; end if;
     return v;
   end if;
   if a->>'source'='employee' then return (select jsonb_build_object('items',coalesce(jsonb_agg(x),'[]'::jsonb)) from(select to_jsonb(t) x from public.employee_comments t where task_id=tid order by created_at desc limit 50 offset coalesce((a->>'offset')::int,0))q);
   else return (select jsonb_build_object('items',coalesce(jsonb_agg(x),'[]'::jsonb)) from(select to_jsonb(t) x from public.project_comments t where project_id=pid and commentable_type='task' and commentable_id=tid order by created_at desc limit 50 offset coalesce((a->>'offset')::int,0))q); end if;
 end if;
 if p_tool='listar_eventos_hub' then
   start_at:=(a->>'from')::timestamptz; end_at:=(a->>'to')::timestamptz;
   if start_at is null or end_at is null or end_at<=start_at or end_at-start_at>interval '120 days' then raise exception 'Elige un rango de hasta 120 días.' using errcode='22023'; end if;
   return (select jsonb_build_object('items',coalesce(jsonb_agg(x),'[]'::jsonb)) from(
    select to_jsonb(e) x from public.calendar_events e where ((public.is_admin() and public.can_access_project(e.project_id)) or public.is_workspace_member(e.workspace_id))
     and e.start_date<end_at and coalesce(e.end_date,e.start_date)>=start_at and e.status<>'cancelled' and (a->>'project_id' is null or e.project_id=(a->>'project_id')::uuid)
    order by e.start_date limit 100 offset coalesce((a->>'offset')::int,0)
   ) q);
 end if;
 if p_tool='actualizar_evento_hub' then
   select to_jsonb(e),e.project_id into b,pid from public.calendar_events e where id=(a->>'event_id')::uuid for update;
   perform nexa_mcp_private.assert_project(pid,true); perform nexa_mcp_private.assert_version(b,a->>'expected_updated_at');
   if patch is null or exists(select 1 from jsonb_object_keys(patch) k where k not in ('title','description','start_date','end_date','location','meeting_url','status')) then raise exception 'Campo de evento no permitido.' using errcode='22023'; end if;
   if b->>'google_event_id' is not null then raise exception 'Este evento está vinculado a Google. Usa las herramientas de Google Calendar.' using errcode='22023'; end if;
   start_at:=coalesce((patch->>'start_date')::timestamptz,(b->>'start_date')::timestamptz); end_at:=coalesce((patch->>'end_date')::timestamptz,(b->>'end_date')::timestamptz);
   if end_at<start_at then raise exception 'Fechas de evento no válidas.' using errcode='22023'; end if;
   update public.calendar_events set title=case when patch?'title' then nullif(trim(patch->>'title'),'') else title end,description=case when patch?'description' then patch->>'description' else description end,
    start_date=start_at,end_date=end_at,location=case when patch?'location' then patch->>'location' else location end,meeting_url=case when patch?'meeting_url' then patch->>'meeting_url' else meeting_url end,
    status=case when patch?'status' then (patch->>'status')::public.calendar_event_status else status end where id=(a->>'event_id')::uuid returning to_jsonb(calendar_events.*) into v;
   return v;
 elsif p_tool='crear_evento_hub' then
   pid:=(a->>'project_id')::uuid; perform nexa_mcp_private.assert_project(pid,true);
   select workspace_id into wid from public.projects where id=pid;
   start_at:=(a->>'start_date')::timestamptz; end_at:=(a->>'end_date')::timestamptz;
   if start_at is null or end_at is null or end_at<=start_at or nullif(trim(a->>'title'),'') is null then raise exception 'Revisa título y fechas del evento.' using errcode='22023'; end if;
   insert into public.calendar_events(workspace_id,project_id,title,description,type,start_date,end_date,all_day,location,meeting_url,created_by)
    values(wid,pid,a->>'title',a->>'description',coalesce(a->>'type','meeting')::public.calendar_event_type,start_at,end_at,coalesce((a->>'all_day')::boolean,false),a->>'location',a->>'meeting_url',u) returning to_jsonb(calendar_events.*) into v;
   return v;
 end if;
 pid:=(a->>'project_id')::uuid;
 perform nexa_mcp_private.assert_project(pid,p_tool in ('registrar_documento','actualizar_documento'));
 if p_tool='listar_documentos' then return (select jsonb_build_object('items',coalesce(jsonb_agg(x),'[]'::jsonb)) from(select to_jsonb(d)-'file_id' x from public.project_deliverables d where project_id=pid order by created_at desc limit 50 offset coalesce((a->>'offset')::int,0))q); end if;
 if p_tool='registrar_documento' then
   if nullif(trim(a->>'title'),'') is null or (a->>'external_link')!~'^https://' then raise exception 'Título y enlace HTTPS requeridos.' using errcode='22023'; end if;
   insert into public.project_deliverables(project_id,title,description,external_link,status,delivered_by,due_date)
    values(pid,a->>'title',a->>'description',a->>'external_link','draft',u,(a->>'due_date')::date) returning to_jsonb(project_deliverables.*)-'file_id' into v;
   return v;
 elsif p_tool='actualizar_documento' then
   select to_jsonb(d) into b from public.project_deliverables d where id=(a->>'document_id')::uuid and project_id=pid for update;
   if b is null then raise exception 'Documento no autorizado.' using errcode='42501'; end if;
   perform nexa_mcp_private.assert_version(b,a->>'expected_updated_at');
   if patch is null or exists(select 1 from jsonb_object_keys(patch)k where k not in ('title','description','external_link','due_date','notes')) or (patch?'external_link' and (patch->>'external_link')!~'^https://') then raise exception 'Datos de documento no válidos.' using errcode='22023'; end if;
   update public.project_deliverables set title=case when patch?'title' then nullif(trim(patch->>'title'),'') else title end,description=case when patch?'description' then patch->>'description' else description end,
    external_link=case when patch?'external_link' then patch->>'external_link' else external_link end,due_date=case when patch?'due_date' then (patch->>'due_date')::date else due_date end,notes=case when patch?'notes' then patch->>'notes' else notes end
    where id=(a->>'document_id')::uuid returning to_jsonb(project_deliverables.*)-'file_id' into v;
   return v;
 end if;
 raise exception 'Herramienta no válida.' using errcode='22023';
end $$;
revoke all on function nexa_mcp_private.collaboration_tool(text,jsonb) from public,anon,authenticated;
insert into nexa_mcp_private.tool_catalog(name,module,write) values
 ('consultar_equipo','team',false),('listar_comentarios','team',false),('agregar_comentario','team',true),('actualizar_entrega','team',true),
 ('listar_eventos_hub','calendar',false),('crear_evento_hub','calendar',true),('actualizar_evento_hub','calendar',true),
 ('listar_documentos','documents',false),('registrar_documento','documents',true),('actualizar_documento','documents',true);

create function nexa_mcp_private.finance_tool(p_tool text,a jsonb) returns jsonb
language plpgsql set search_path='' as $$
declare u uuid:=auth.uid(); b public.finance_books;v jsonb;wid uuid; amount_value numeric;kind_value text;row_id uuid;total_income numeric;total_expense numeric;lt public.finance_loans;
begin
 if p_tool='estado_operacion'then return(select jsonb_build_object('operation_id',operation_id,'tool',tool,'status',status,'created_at',created_at,'note',case when status='uncertain'then'Comprueba el resultado en el proveedor antes de iniciar una operación nueva.'else''end)from nexa_mcp_private.external_jobs where user_id=u and operation_id=(a->>'operation_id')::uuid order by created_at desc limit 1);end if;
 if p_tool='generar_informe' then
   if a->>'project_id' is not null then perform nexa_mcp_private.assert_project((a->>'project_id')::uuid);end if;
   return jsonb_build_object('timezone','America/Bogota','as_of',now(),
    'projects',(select coalesce(jsonb_agg(x),'[]'::jsonb) from(select jsonb_build_object('status',p.status,'count',count(*))x from public.projects p where ((public.is_admin() and public.can_access_project(p.id))or public.is_own_project(p.id)) and (a->>'project_id' is null or p.id=(a->>'project_id')::uuid) group by p.status)q),
    'tasks',(select coalesce(jsonb_agg(x),'[]'::jsonb) from(select jsonb_build_object('status',t.status,'count',count(*),'overdue',count(*)filter(where t.due_date<(now()at time zone'America/Bogota')::date and t.status not in('completed','finished','approved','cancelled')))x from public.project_tasks t join public.project_sections s on s.id=t.section_id join public.project_phases ph on ph.id=s.phase_id where ((public.is_admin()and public.can_access_project(ph.project_id))or public.is_own_project(ph.project_id)) and(a->>'project_id' is null or ph.project_id=(a->>'project_id')::uuid) group by t.status)q),
    'my_agenda',(select count(*)from public.admin_tasks where admin_id=u and status<>'completed'),
    'note','Resumen operativo sin datos contables. Consulta cada contabilidad con el permiso financiero correspondiente.');
 end if;
 if not public.is_admin() then raise exception 'Finanzas requiere una cuenta administrativa activa.' using errcode='42501';end if;
 if p_tool='listar_contabilidades' then return(select jsonb_build_object('items',coalesce(jsonb_agg(jsonb_build_object('id',id,'name',name,'book_type',book_type,'visibility',visibility,'currency',currency,'can_edit',public.owns_finance_book(id))),'[]'::jsonb))from public.finance_books where public.can_access_finance_book(id));end if;
 if p_tool='crear_contabilidad' then
   if nullif(trim(a->>'name'),'')is null or coalesce(a->>'book_type','personal')not in('personal','business')or coalesce(a->>'visibility','private')not in('private','public')then raise exception 'Datos de contabilidad no válidos.'using errcode='22023';end if;
   insert into public.finance_books(admin_id,name,book_type,visibility,currency,start_date)values(u,a->>'name',coalesce(a->>'book_type','personal'),coalesce(a->>'visibility','private'),'COP',(now()at time zone'America/Bogota')::date)returning to_jsonb(finance_books.*)into v;return v;
 end if;
 select * into b from public.finance_books where id=(a->>'book_id')::uuid for update;
 if not found or not public.can_access_finance_book(b.id) then raise exception 'Contabilidad no autorizada.'using errcode='42501';end if;
 if p_tool='consultar_finanzas' then
   if b.book_type='personal' then return public.finance_personal_snapshot(b.id);end if;
   select coalesce(sum(amount),0)into total_income from public.finance_incomes where book_id=b.id and deleted_at is null and status in('confirmed','paid');
   select coalesce(sum(amount),0)into total_expense from public.finance_expenses where book_id=b.id and deleted_at is null and status in('confirmed','paid');
   return jsonb_build_object('book',to_jsonb(b),'income',total_income,'expense',total_expense,'balance',total_income-total_expense,
    'incomes',(select coalesce(jsonb_agg(x),'[]'::jsonb)from(select to_jsonb(i)x from public.finance_incomes i where book_id=b.id and deleted_at is null order by entry_date desc,id limit 50 offset coalesce((a->>'offset')::int,0))q),
    'expenses',(select coalesce(jsonb_agg(x),'[]'::jsonb)from(select to_jsonb(i)x from public.finance_expenses i where book_id=b.id and deleted_at is null order by entry_date desc,id limit 50 offset coalesce((a->>'offset')::int,0))q),
    'loans',(select coalesce(jsonb_agg(to_jsonb(l)||jsonb_build_object('remaining',greatest(0,l.principal-l.paid_amount))),'[]'::jsonb)from public.finance_loans l where book_id=b.id and deleted_at is null));
 end if;
 if not public.owns_finance_book(b.id) then raise exception 'Solo el creador puede modificar esta contabilidad.'using errcode='42501';end if;
 if p_tool='registrar_finanzas_personales' then
   if b.book_type<>'personal' then raise exception 'Selecciona una contabilidad personal.'using errcode='22023';end if;
   if a->>'action' not in('account','account_details','debt','debt_details','transaction','payment','confirm','reverse','debt_adjustment','reminder','reminder_done','goal','goal_progress','budget')then raise exception 'Operación personal no válida.'using errcode='22023';end if;
   return public.finance_personal_mutate(b.id,a->>'action',a->'data',(a->>'operation_id')::uuid);
 elsif p_tool='registrar_movimiento_empresarial' then
   if b.book_type<>'business' then raise exception 'Selecciona una contabilidad empresarial.'using errcode='22023';end if;
   kind_value:=a->>'kind';amount_value:=(a->>'amount')::numeric;
   if amount_value is null or amount_value<=0 or amount_value::text in('NaN','Infinity','-Infinity')or round(amount_value,2)<>amount_value then raise exception 'Indica un monto positivo con hasta dos decimales.'using errcode='22023';end if;
   if(a->>'date')::date>(now()at time zone'America/Bogota')::date then raise exception 'No registres movimientos futuros como realizados.'using errcode='22023';end if;
   if nullif(trim(a->>'concept'),'')is null then raise exception 'Indica el concepto.'using errcode='22023';end if;
   if kind_value='income' then insert into public.finance_incomes(admin_id,book_id,entry_date,concept,amount,currency,status,created_by,notes)values(u,b.id,coalesce((a->>'date')::date,(now() at time zone 'America/Bogota')::date),a->>'concept',amount_value,b.currency,'confirmed',u,a->>'notes')returning to_jsonb(finance_incomes.*)into v;
   elsif kind_value='expense' then insert into public.finance_expenses(admin_id,book_id,entry_date,concept,amount,currency,status,created_by,notes)values(u,b.id,coalesce((a->>'date')::date,(now() at time zone 'America/Bogota')::date),a->>'concept',amount_value,b.currency,'confirmed',u,a->>'notes')returning to_jsonb(finance_expenses.*)into v;
   elsif kind_value='loan' then insert into public.finance_loans(admin_id,book_id,loan_type,counterparty,principal,start_date,notes)values(u,b.id,coalesce(a->>'loan_type','received')::public.finance_loan_type,a->>'concept',amount_value,coalesce((a->>'date')::date,(now() at time zone 'America/Bogota')::date),a->>'notes')returning to_jsonb(finance_loans.*)into v;
   elsif kind_value='loan_payment' then
     select * into lt from public.finance_loans where id=(a->>'loan_id')::uuid and book_id=b.id and deleted_at is null for update;
     if not found or amount_value>lt.principal-lt.paid_amount then raise exception 'Préstamo no disponible o abono superior al saldo.'using errcode='22023';end if;
     update public.finance_loans set paid_amount=paid_amount+amount_value,status=case when paid_amount+amount_value>=principal then 'paid'::public.finance_loan_status else status end where id=lt.id returning to_jsonb(finance_loans.*)into v;
     if lt.loan_type='received' then insert into public.finance_expenses(admin_id,book_id,entry_date,concept,amount,currency,status,created_by,notes)values(u,b.id,coalesce((a->>'date')::date,(now() at time zone 'America/Bogota')::date),a->>'concept',amount_value,b.currency,'confirmed',u,'Abono a préstamo '||lt.id::text);
     else insert into public.finance_incomes(admin_id,book_id,entry_date,concept,amount,currency,status,created_by,notes)values(u,b.id,coalesce((a->>'date')::date,(now() at time zone 'America/Bogota')::date),a->>'concept',amount_value,b.currency,'confirmed',u,'Abono a préstamo '||lt.id::text);end if;
   else raise exception 'Movimiento empresarial no válido.'using errcode='22023';end if;
   return v;
 end if;
 raise exception 'Herramienta financiera no válida.'using errcode='22023';
end $$;
revoke all on function nexa_mcp_private.finance_tool(text,jsonb)from public,anon,authenticated;
insert into nexa_mcp_private.tool_catalog(name,module,write)values('generar_informe','reports',false),('listar_contabilidades','finance',false),('consultar_finanzas','finance',false),('crear_contabilidad','finance',true),('registrar_finanzas_personales','finance',true),('registrar_movimiento_empresarial','finance',true);

create function nexa_mcp_private.users_tool(p_tool text,a jsonb)returns jsonb language plpgsql set search_path=''as $$
declare u uuid:=auth.uid();tid uuid;target public.profiles;v jsonb;mode_value text;keys text[];pids uuid[];
begin
 if not public.is_owner()then raise exception 'Solo el propietario puede gestionar usuarios y permisos.'using errcode='42501';end if;
 if p_tool='listar_usuarios' then return(select jsonb_build_object('items',coalesce(jsonb_agg(x),'[]'::jsonb),'employee_roles',(select coalesce(jsonb_agg(jsonb_build_object('key',key,'label',label)),'[]'::jsonb)from public.employee_roles where is_active),'permission_keys',jsonb_build_array('projects.view_all','projects.view_assigned','projects.view_own','employees.manage'))from(
 select jsonb_build_object('id',p.id,'name',p.full_name,'email',p.email,'role',p.role,'is_active',p.is_active,'project_access_mode',p.project_access_mode,'updated_at',p.updated_at,
 'permissions',(select coalesce(jsonb_agg(permission_key),'[]'::jsonb)from public.user_permissions where user_id=p.id),
 'project_ids',(select coalesce(jsonb_agg(project_id),'[]'::jsonb)from public.admin_project_access where user_id=p.id))x from public.profiles p where(coalesce(a->>'search','')=''or p.full_name ilike'%'||(a->>'search')||'%')order by p.full_name limit 50 offset coalesce((a->>'offset')::int,0))q);end if;
 if p_tool<>'actualizar_acceso_usuario'then raise exception 'Operación no válida.'using errcode='22023';end if;
 if(a->>'confirm')::boolean is distinct from true then raise exception 'Confirma el cambio concreto de acceso antes de ejecutarlo.'using errcode='22023';end if;
 tid:=(a->>'user_id')::uuid;select * into target from public.profiles where id=tid for update;
 if not found or target.role='owner'or tid=u then raise exception 'No se puede cambiar el propietario ni tu propio acceso.'using errcode='42501';end if;
 perform nexa_mcp_private.assert_version(to_jsonb(target),a->>'expected_updated_at');
 if a?'permissions'or a?'project_access_mode'or a?'project_ids'then
   if target.role<>'admin'then raise exception 'Los permisos administrativos requieren un administrador existente.'using errcode='22023';end if;
   if a?'permissions'then
     select coalesce(array_agg(x),'{}')into keys from jsonb_array_elements_text(a->'permissions')x;
     if not(keys<@array['projects.view_all','projects.view_assigned','projects.view_own','employees.manage'])then raise exception 'Permisos fuera del catálogo.'using errcode='22023';end if;
   else select coalesce(array_agg(permission_key),'{}')into keys from public.user_permissions where user_id=tid;end if;
   mode_value:=coalesce(a->>'project_access_mode',target.project_access_mode,'own');
   if mode_value not in('all','selected','own')then raise exception 'Modo de proyectos no válido.'using errcode='22023';end if;
   keys:=array_remove(array_remove(array_remove(keys,'projects.view_all'),'projects.view_assigned'),'projects.view_own');
   keys:=keys||case mode_value when'all'then'projects.view_all'when'selected'then'projects.view_assigned'else'projects.view_own'end;
   if a?'project_ids'then
     select coalesce(array_agg(x::uuid),'{}')into pids from jsonb_array_elements_text(a->'project_ids')x;
     if exists(select 1 from unnest(pids)x where not exists(select 1 from public.projects where id=x))then raise exception 'Proyecto asignado inexistente.'using errcode='22023';end if;
     delete from public.admin_project_access where user_id=tid;
     if mode_value='selected'then insert into public.admin_project_access(user_id,project_id)select tid,x from unnest(pids)x on conflict do nothing;end if;
   elsif mode_value<>'selected'then delete from public.admin_project_access where user_id=tid;end if;
   delete from public.user_permissions where user_id=tid;
   insert into public.user_permissions(user_id,permission_key,granted_by)select tid,k,u from(select distinct unnest(keys)k)q;
   update public.profiles set project_access_mode=mode_value where id=tid;
 end if;
 if a?'is_active'then
   update public.profiles set is_active=(a->>'is_active')::boolean where id=tid;
   if(a->>'is_active')::boolean=false then update nexa_mcp_private.connections set revoked_at=now()where user_id=tid;delete from auth.sessions where user_id=tid;end if;
 end if;
 return(select jsonb_build_object('id',id,'role',role,'name',full_name,'is_active',is_active,'project_access_mode',project_access_mode,'updated_at',updated_at)from public.profiles where id=tid);
end $$;

create function nexa_mcp_private.external_context(p_tool text,a jsonb,u uuid)returns jsonb language plpgsql set search_path=''as $$
declare p public.projects;target_role text;
begin
 if p_tool in('crear_cliente','invitar_colaborador')then
   if not public.is_admin()or(p_tool='invitar_colaborador'and not public.is_owner())then raise exception 'No tienes permiso para invitar esta cuenta.'using errcode='42501';end if;
   if(a->>'confirm')::boolean is distinct from true then raise exception 'Confirma el correo y rol de la invitación.'using errcode='22023';end if;
   if nullif(trim(a->>'name'),'')is null or(a->>'email')!~'^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$'then raise exception 'Nombre o correo no válido.'using errcode='22023';end if;
   target_role:=case when p_tool='crear_cliente'then'client'else a->>'role'end;
   if target_role not in('client','admin','employee')or target_role is null then raise exception 'No se puede invitar un propietario.'using errcode='22023';end if;
   if exists(select 1 from auth.users where lower(email)=lower(a->>'email'))then raise exception 'Este correo ya tiene cuenta. Consulta sus accesos en lugar de volver a invitarlo.'using errcode='22023';end if;
   if target_role='client'and nullif(trim(a->>'company'),'')is null then raise exception 'Indica el nombre del cliente o empresa.'using errcode='22023';end if;
   if target_role='employee'and not exists(select 1 from public.employee_roles where key=a->>'role_key'and is_active)then raise exception 'Selecciona un rol de empleado activo.'using errcode='22023';end if;
   return jsonb_build_object('role',target_role,'email',lower(trim(a->>'email')));
 end if;
 if not public.is_admin()then raise exception 'La conexión personal con Google requiere acceso administrativo.'using errcode='42501';end if;
 if p_tool in('buscar_archivos_drive','crear_carpeta_drive')then
   perform nexa_mcp_private.assert_project((a->>'project_id')::uuid,p_tool='crear_carpeta_drive');
   select *into p from public.projects where id=(a->>'project_id')::uuid;
   if p.drive_folder_id is null then raise exception 'Vincula primero la carpeta de Drive a este proyecto en Nexa Hub.'using errcode='22023';end if;
   return jsonb_build_object('root_folder',p.drive_folder_id);
 end if;
 return '{}'::jsonb;
end $$;

create function nexa_mcp_private.external_finish(p_tool text,a jsonb,r jsonb,u uuid)returns jsonb language plpgsql set search_path=''as $$
declare tid uuid;target_role text;v jsonb;wid uuid;
begin
 if p_tool not in('crear_cliente','invitar_colaborador')then return r;end if;
 if not public.is_admin()or(p_tool='invitar_colaborador'and not public.is_owner())then raise exception 'Los permisos cambiaron durante la invitación.'using errcode='42501';end if;
 tid:=(r->>'user_id')::uuid;target_role:=case when p_tool='crear_cliente'then'client'else a->>'role'end;
 if target_role not in('client','admin','employee')or not exists(select 1 from auth.users where id=tid and lower(email)=lower(trim(a->>'email')))then raise exception 'La identidad devuelta no coincide con la invitación.'using errcode='22023';end if;
 if exists(select 1 from public.profiles where id=tid and role='owner')then raise exception 'No se puede cambiar un propietario.'using errcode='42501';end if;
 update public.profiles set role=target_role::public.user_role,full_name=a->>'name',phone=a->>'phone',created_by=u,project_access_mode='own',is_active=true where id=tid;
 if target_role='admin'then insert into public.user_permissions(user_id,permission_key,granted_by)values(tid,'projects.view_own',u)on conflict do nothing;
 elsif target_role='client'then insert into public.workspaces(client_id,name,city,notes,created_by)values(tid,a->>'company',a->>'city',a->>'notes',u)returning id into wid;
 else insert into public.employees(profile_id,first_name,last_name,role_key,created_by)values(tid,a->>'name','',a->>'role_key',u);end if;
 return jsonb_build_object('user_id',tid,'name',a->>'name','email',a->>'email','role',target_role,'workspace_id',wid,'invitation_sent',true);
end $$;
revoke all on function nexa_mcp_private.users_tool(text,jsonb),nexa_mcp_private.external_context(text,jsonb,uuid),nexa_mcp_private.external_finish(text,jsonb,jsonb,uuid)from public,anon,authenticated;
insert into nexa_mcp_private.tool_catalog(name,module,write)values('listar_usuarios','users',false),('actualizar_acceso_usuario','users',true);
insert into nexa_mcp_private.tool_catalog(name,module,write,external)values
 ('crear_cliente','clients',true,true),('invitar_colaborador','users',true,true),('conexiones_google','calendar',false,true),
 ('listar_calendarios_google','calendar',false,true),('buscar_eventos_google','calendar',false,true),('obtener_evento_google','calendar',false,true),('consultar_disponibilidad_google','calendar',false,true),('crear_evento_google','calendar',true,true),('actualizar_evento_google','calendar',true,true),
 ('buscar_archivos_drive','documents',false,true),('crear_carpeta_drive','documents',true,true);
insert into nexa_mcp_private.tool_catalog(name,module,write)values('crear_seccion_proyecto','projects',true),('estado_operacion','reports',false);
