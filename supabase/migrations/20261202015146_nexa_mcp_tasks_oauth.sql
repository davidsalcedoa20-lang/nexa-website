-- Isolated, task-only credentials: never mint a general Supabase user session.
create schema if not exists nexa_mcp_private;
revoke all on schema nexa_mcp_private from public, anon, authenticated;

create table nexa_mcp_private.clients (
  id uuid primary key, name text not null, redirect_uris jsonb not null,
  created_at timestamptz not null default now()
);
create table nexa_mcp_private.codes (
  hash text primary key, user_id uuid not null references public.profiles(id) on delete cascade,
  client_id uuid not null references nexa_mcp_private.clients(id) on delete cascade,
  redirect_uri text not null, challenge text not null, scopes text[] not null, resource text not null,
  expires_at timestamptz not null default now() + interval '5 minutes'
);
create table nexa_mcp_private.connections (
  id uuid primary key default gen_random_uuid(), user_id uuid not null references public.profiles(id) on delete cascade,
  client_id uuid not null references nexa_mcp_private.clients(id) on delete cascade,
  scopes text[] not null, resource text not null,
  access_hash text not null unique, refresh_hash text not null unique,
  created_at timestamptz not null default now(), last_used_at timestamptz,
  access_expires_at timestamptz not null default now() + interval '1 hour',
  expires_at timestamptz not null default now() + interval '30 days', revoked_at timestamptz
);
create index on nexa_mcp_private.connections(user_id);
create table nexa_mcp_private.used_refresh (
  hash text primary key, connection_id uuid not null references nexa_mcp_private.connections(id) on delete cascade
);
create table nexa_mcp_private.audit (
  id uuid primary key default gen_random_uuid(), connection_id uuid not null references nexa_mcp_private.connections(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  operation_id uuid not null, action text not null, source text not null,
  task_id uuid not null, request jsonb not null, before_value jsonb, after_value jsonb not null,
  created_at timestamptz not null default now(), unique(connection_id, operation_id)
);
create index on nexa_mcp_private.audit(user_id,created_at desc);
create table nexa_mcp_private.rates (
  key text not null, minute timestamptz not null, requests integer not null default 1,
  primary key(key,minute)
);
alter table nexa_mcp_private.clients enable row level security;
alter table nexa_mcp_private.codes enable row level security;
alter table nexa_mcp_private.connections enable row level security;
alter table nexa_mcp_private.used_refresh enable row level security;
alter table nexa_mcp_private.audit enable row level security;
alter table nexa_mcp_private.rates enable row level security;

create function nexa_mcp_private.gateway(p_action text, p_args jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  u uuid; c nexa_mcp_private.connections%rowtype; code nexa_mcp_private.codes%rowtype;
  cl nexa_mcp_private.clients%rowtype; a jsonb; b jsonb; v jsonb; patch jsonb;
  tool text; src text; tid uuid; pid uuid; owner_id uuid; is_staff boolean; employee_manager boolean;
  project_read boolean; project_write boolean; offset_n integer; max_n integer; n integer; v_title text;
  requested_scopes text[]; operation uuid; resource constant text := 'https://www.nexaorigin.com/mcp';
begin
  if p_action = 'rate' then
    insert into nexa_mcp_private.rates(key,minute) values (p_args->>'key',date_trunc('minute',now()))
    on conflict(key,minute) do update set requests=nexa_mcp_private.rates.requests+1 returning requests into n;
    -- Return an error (rather than raising) so denied attempts still count.
    if n > least((p_args->>'max')::integer,120) then return jsonb_build_object('rate_limited',true); end if;
    delete from nexa_mcp_private.rates where minute < now()-interval '1 day';
    delete from nexa_mcp_private.codes where expires_at < now();
    return '{}'::jsonb;
  end if;
  if p_action='register' then
    insert into nexa_mcp_private.clients(id,name,redirect_uris) values ((p_args->>'client_id')::uuid,p_args->>'client_name',p_args->'redirect_uris');
    return '{}'::jsonb;
  end if;
  if p_action in ('inspect','approve','connections','revoke_connection') then
    u := (p_args->>'user_id')::uuid;
    if not exists(select 1 from public.profiles where id=u and is_active is distinct from false) then raise exception 'La cuenta no tiene acceso activo a Nexa.' using errcode='42501'; end if;
    if p_action='connections' then
      select coalesce(jsonb_agg(x order by x->>'created_at' desc),'[]'::jsonb) into v from (
        select jsonb_build_object('id',s.id,'client_name',cc.name,'scopes',s.scopes,'created_at',s.created_at,'last_used_at',s.last_used_at,'expires_at',s.expires_at,'revoked_at',s.revoked_at) x
        from nexa_mcp_private.connections s join nexa_mcp_private.clients cc on cc.id=s.client_id
        where s.user_id=u order by s.created_at desc limit 100
      ) t;
      return jsonb_build_object('connections',v,'history',(select coalesce(jsonb_agg(x),'[]'::jsonb) from (
        select jsonb_build_object('action',aa.action,'source',aa.source,'task_id',aa.task_id,'title',coalesce(aa.after_value->>'title',aa.after_value->>'name'),'created_at',aa.created_at) x
        from nexa_mcp_private.audit aa where aa.user_id=u order by aa.created_at desc limit 30
      ) h));
    end if;
    if p_action='revoke_connection' then
      update nexa_mcp_private.connections set revoked_at=now() where id=(p_args->>'connection_id')::uuid and user_id=u;
      return jsonb_build_object('revoked',true);
    end if;
    select * into cl from nexa_mcp_private.clients where id=(p_args->>'client_id')::uuid;
    if not found or not(cl.redirect_uris ? (p_args->>'redirect_uri')) then raise exception 'Cliente o retorno no autorizado.' using errcode='22023'; end if;
    if p_action='inspect' then
      return jsonb_build_object('client_name',cl.name,'redirect_uri',p_args->>'redirect_uri','user_name',(select full_name from public.profiles where id=u));
    end if;
    select array_agg(x) into requested_scopes from jsonb_array_elements_text(p_args->'scopes') x;
    if not(requested_scopes @> array['tasks:read'] and requested_scopes <@ array['tasks:read','tasks:write']) or p_args->>'resource' <> resource then raise exception 'Permisos no válidos.' using errcode='22023'; end if;
    insert into nexa_mcp_private.codes(hash,user_id,client_id,redirect_uri,challenge,scopes,resource)
      values(p_args->>'code_hash',u,cl.id,p_args->>'redirect_uri',p_args->>'challenge',requested_scopes,resource);
    return '{}'::jsonb;
  end if;
  if p_action='exchange' then
    select * into code from nexa_mcp_private.codes where hash=p_args->>'code_hash' for update;
    if not found or code.expires_at <= now() or code.client_id::text is distinct from p_args->>'client_id'
      or code.redirect_uri is distinct from p_args->>'redirect_uri' or code.challenge is distinct from p_args->>'challenge'
      or code.resource is distinct from p_args->>'resource'
      or not exists(select 1 from public.profiles where id=code.user_id and is_active is distinct from false)
    then return jsonb_build_object('error','invalid_grant','error_description','Código inválido, vencido o ya utilizado.'); end if;
    delete from nexa_mcp_private.codes where hash=code.hash;
    insert into nexa_mcp_private.connections(user_id,client_id,scopes,resource,access_hash,refresh_hash)
      values(code.user_id,code.client_id,code.scopes,code.resource,p_args->>'access_hash',p_args->>'refresh_hash');
    return jsonb_build_object('scopes',code.scopes);
  end if;
  if p_action='refresh' then
    select * into c from nexa_mcp_private.connections where refresh_hash=p_args->>'old_hash' for update;
    if not found then
      -- A used refresh token indicates replay: revoke the entire connection.
      update nexa_mcp_private.connections set revoked_at=now() where id in (
        select connection_id from nexa_mcp_private.used_refresh where hash=p_args->>'old_hash'
      ) and client_id::text=p_args->>'client_id';
      return jsonb_build_object('error','invalid_grant');
    end if;
    if c.revoked_at is not null or c.expires_at <= now() or c.client_id::text is distinct from p_args->>'client_id'
      or c.resource is distinct from p_args->>'resource' or not exists(select 1 from public.profiles where id=c.user_id and is_active is distinct from false)
    then return jsonb_build_object('error','invalid_grant'); end if;
    if p_args->>'scope' is not null and p_args->>'scope' <> array_to_string(c.scopes,' ') then return jsonb_build_object('error','invalid_scope'); end if;
    insert into nexa_mcp_private.used_refresh(hash,connection_id) values(c.refresh_hash,c.id);
    update nexa_mcp_private.connections set access_hash=p_args->>'access_hash',refresh_hash=p_args->>'refresh_hash',access_expires_at=now()+interval '1 hour' where id=c.id;
    return jsonb_build_object('scopes',c.scopes);
  end if;
  if p_action='revoke_token' then
    update nexa_mcp_private.connections set revoked_at=now() where client_id::text=p_args->>'client_id' and (access_hash=p_args->>'token_hash' or refresh_hash=p_args->>'token_hash');
    return '{}'::jsonb;
  end if;
  if p_action not in ('authenticate','tool') then raise exception 'Acción no permitida.' using errcode='22023'; end if;
  select * into c from nexa_mcp_private.connections where access_hash=p_args->>'token_hash' for update;
  if not found or c.revoked_at is not null or c.access_expires_at <= now() or c.expires_at <= now() or c.resource is distinct from p_args->>'resource'
    or not exists(select 1 from public.profiles where id=c.user_id and is_active is distinct from false)
  then raise exception 'Conexión inválida, vencida o revocada.' using errcode='28000'; end if;
  if p_action='authenticate' then return jsonb_build_object('id',c.id,'scopes',c.scopes); end if;
  u:=c.user_id; a:=coalesce(p_args->'input','{}'::jsonb); tool:=p_args->>'tool'; src:=a->>'source';
  -- Only this service-role-only gateway establishes the identity used by existing
  -- Nexa permission helpers. No caller-supplied role or claims are accepted.
  perform set_config('request.jwt.claims',jsonb_build_object('sub',u,'role','authenticated')::text,true);
  perform set_config('request.jwt.claim.sub',u::text,true);
  is_staff:=public.is_admin(); employee_manager:=public.can_manage_employees();
  if not ('tasks:read'=any(c.scopes)) then raise exception 'Sin permiso de consulta.' using errcode='42501'; end if;
  update nexa_mcp_private.connections set last_used_at=now() where id=c.id;
  if tool='mi_cuenta' then
    return (select jsonb_build_object('id',id,'name',full_name,'role',role,'scopes',c.scopes,'timezone','America/Bogota') from public.profiles where id=u);
  end if;
  if tool='buscar_responsables' then
    if not is_staff then raise exception 'Solo administradores pueden listar responsables.' using errcode='42501'; end if;
    return (select jsonb_build_object('items',coalesce(jsonb_agg(x),'[]'::jsonb),'limit',50) from (
      select jsonb_build_object('id',id,'name',full_name,'role',role) x from public.profiles where is_active is distinct from false
        and role in ('admin','owner','client') and (coalesce(a->>'search','')='' or full_name ilike '%'||(a->>'search')||'%') order by full_name limit 50
    ) s);
  end if;
  offset_n:=greatest(0,least(coalesce((a->>'offset')::integer,0),100000));
  if tool='buscar_proyectos' then
    if src='employee' then
      select coalesce(jsonb_agg(x),'[]'::jsonb) into v from (
        select jsonb_build_object('id',p.id,'name',p.title,'source','employee') x from public.employee_projects p
        where (employee_manager or p.employee_id=public.current_employee_id())
          and (coalesce(a->>'search','')='' or p.title ilike '%'||(a->>'search')||'%') order by p.title limit 50 offset offset_n
      ) q;
    else
      select coalesce(jsonb_agg(x),'[]'::jsonb) into v from (
        select jsonb_build_object('id',p.id,'name',p.name,'source','project','sections',(
          select coalesce(jsonb_agg(jsonb_build_object('id',s.id,'name',s.name,'phase',ph.name)),'[]'::jsonb)
          from public.project_phases ph join public.project_sections s on s.phase_id=ph.id where ph.project_id=p.id
        )) x from public.projects p where ((is_staff and public.can_access_project(p.id)) or public.is_own_project(p.id))
          and (coalesce(a->>'search','')='' or p.name ilike '%'||(a->>'search')||'%') order by p.name limit 50 offset offset_n
      ) q;
    end if;
    return jsonb_build_object('items',v,'offset',offset_n,'limit',50,'next_offset',case when jsonb_array_length(v)=50 then offset_n+50 else null end);
  end if;
  if tool='buscar_tareas' then
    select coalesce(jsonb_agg(x order by x->>'date' nulls last,x->>'id'),'[]'::jsonb) into v from (
      select x from (
        select jsonb_build_object('source','project','id',t.id,'title',t.title,'description',t.description,'status',t.status,'priority',t.priority,'date',t.due_date,'assignee_id',t.assignee_id,'project_id',ph.project_id,'section_id',t.section_id,'updated_at',t.updated_at) x,
          t.title title,t.status::text status,t.due_date dt,t.assignee_id assigned
        from public.project_tasks t join public.project_sections s on s.id=t.section_id join public.project_phases ph on ph.id=s.phase_id
        where (src is null or src='project') and ((is_staff and public.can_access_project(ph.project_id)) or public.is_own_project(ph.project_id))
        union all
        select jsonb_build_object('source','agenda','id',t.id,'title',t.title,'description',t.description,'status',t.status,'priority',t.priority,'date',t.task_date,'time',t.task_time,'project_id',t.project_id,'updated_at',t.updated_at),t.title,t.status::text,t.task_date,t.admin_id
        from public.admin_tasks t where (src is null or src='agenda') and is_staff and t.admin_id=u
        union all
        select jsonb_build_object('source','employee','id',t.id,'title',t.name,'description',t.description,'status',t.status,'priority',t.priority,'date',t.delivery_date,'project_id',t.project_id,'updated_at',t.updated_at),t.name,t.status,t.delivery_date,e.profile_id
        from public.employee_tasks t join public.employee_projects p on p.id=t.project_id join public.employees e on e.id=p.employee_id
        where (src is null or src='employee') and (employee_manager or p.employee_id=public.current_employee_id())
      ) all_tasks where (coalesce(a->>'search','')='' or title ilike '%'||(a->>'search')||'%')
        and (coalesce(a->>'status','')='' or status=a->>'status') and (a->>'from' is null or dt >= (a->>'from')::date)
        and (a->>'to' is null or dt <= (a->>'to')::date) and (coalesce((a->>'only_mine')::boolean,false)=false or assigned=u)
      order by dt nulls last,x->>'id' limit 50 offset offset_n
    ) q;
    return jsonb_build_object('items',v,'offset',offset_n,'limit',50,'next_offset',case when jsonb_array_length(v)=50 then offset_n+50 else null end);
  end if;
  if tool not in ('obtener_tarea','crear_tarea','actualizar_tarea') or src not in ('project','agenda','employee') or src is null then raise exception 'Herramienta u origen no permitido.' using errcode='22023'; end if;
  if tool <> 'obtener_tarea' then
    if not('tasks:write'=any(c.scopes)) then raise exception 'La conexión solo permite consultar.' using errcode='42501'; end if;
    operation:=(a->>'operation_id')::uuid;
    if operation is null then raise exception 'Falta identificador de operación.' using errcode='22023'; end if;
    select request,after_value into b,v from nexa_mcp_private.audit where connection_id=c.id and operation_id=operation;
    if found then
      if b is distinct from a then raise exception 'El identificador ya fue utilizado para otra operación.' using errcode='22023'; end if;
      return v;
    end if;
  end if;
  tid:=(a->>'task_id')::uuid;
  if tool in ('obtener_tarea','actualizar_tarea') then
    if src='project' then
      select to_jsonb(t),ph.project_id into b,pid from public.project_tasks t join public.project_sections s on s.id=t.section_id join public.project_phases ph on ph.id=s.phase_id where t.id=tid for update of t;
      project_read:=(is_staff and public.can_access_project(pid)) or public.is_own_project(pid);
      project_write:=(is_staff and public.can_access_project(pid)) or (b->>'task_type'='client' and (b->>'assignee_id')::uuid=u and public.is_own_project(pid));
    elsif src='agenda' then
      select to_jsonb(t),t.admin_id into b,owner_id from public.admin_tasks t where t.id=tid for update;
      project_read:=is_staff and owner_id=u; project_write:=project_read;
    else
      select to_jsonb(t),p.employee_id into b,owner_id from public.employee_tasks t join public.employee_projects p on p.id=t.project_id where t.id=tid for update of t;
      project_read:=employee_manager or owner_id=public.current_employee_id(); project_write:=project_read;
    end if;
    if b is null or not coalesce(project_read,false) then raise exception 'Tarea no disponible para tu cuenta.' using errcode='42501'; end if;
    if tool='obtener_tarea' then return b||jsonb_build_object('source',src); end if;
    if not coalesce(project_write,false) then raise exception 'No tienes permiso para modificar esta tarea.' using errcode='42501'; end if;
    if (a->>'expected_updated_at') is null or (a->>'expected_updated_at')::timestamptz is distinct from (b->>'updated_at')::timestamptz then raise exception 'La tarea cambió. Consúltala nuevamente antes de editar.' using errcode='22023'; end if;
    patch:=a->'patch';
    if patch is null or jsonb_typeof(patch)<>'object' or patch='{}'::jsonb then raise exception 'No hay cambios.' using errcode='22023'; end if;
    if exists(select 1 from jsonb_object_keys(patch) k where k not in ('title','description','status','priority','date','assignee_id')) then raise exception 'Campo no permitido.' using errcode='22023'; end if;
    if src='project' and not is_staff and (patch - 'status') <> '{}'::jsonb then raise exception 'Solo puedes cambiar el estado de tus tareas de cliente.' using errcode='42501'; end if;
    if src='project' and b->>'task_type'='approval' and patch ? 'status' then raise exception 'Las aprobaciones se resuelven en Nexa Hub.' using errcode='22023'; end if;
    if src='employee' and not employee_manager and (patch - 'status' - 'description') <> '{}'::jsonb then raise exception 'Solo puedes actualizar el avance y la descripción de tus entregas.' using errcode='42501'; end if;
    if src <> 'project' and patch ? 'assignee_id' then raise exception 'El responsable se determina por la agenda o proyecto del equipo.' using errcode='22023'; end if;
    if patch ? 'title' and (nullif(trim(patch->>'title'),'') is null or length(patch->>'title')>500) then raise exception 'Título no válido.' using errcode='22023'; end if;
    if src='project' and patch ? 'status' and not coalesce(patch->>'status'=any(array['pending','in_progress','blocked','completed','finished','cancelled']),false) then raise exception 'Estado no permitido. Las aprobaciones se gestionan en el Hub.' using errcode='22023'; end if;
    if src='project' and not is_staff and patch ? 'status' and not coalesce(patch->>'status'=any(array['pending','in_progress','completed']),false) then raise exception 'Estado de cliente no válido.' using errcode='22023'; end if;
    if patch ? 'assignee_id' and patch->>'assignee_id' is not null and not exists(select 1 from public.profiles where id=(patch->>'assignee_id')::uuid and is_active is distinct from false and role in ('admin','owner','client')) then raise exception 'Responsable no disponible.' using errcode='22023'; end if;
    if src='project' then
      update public.project_tasks set title=case when patch?'title' then patch->>'title' else title end,
        description=case when patch?'description' then patch->>'description' else description end,
        status=case when patch?'status' then (patch->>'status')::public.progress_status else status end,
        priority=case when patch?'priority' then (patch->>'priority')::public.task_priority else priority end,
        due_date=case when patch?'date' then (patch->>'date')::date else due_date end,
        assignee_id=case when patch?'assignee_id' then (patch->>'assignee_id')::uuid else assignee_id end,
        updated_at=clock_timestamp() where id=tid returning to_jsonb(project_tasks.*) into v;
    elsif src='agenda' then
      update public.admin_tasks set title=case when patch?'title' then patch->>'title' else title end,
        description=case when patch?'description' then patch->>'description' else description end,
        status=case when patch?'status' then (patch->>'status')::public.admin_task_status else status end,
        priority=case when patch?'priority' then (patch->>'priority')::public.admin_task_priority else priority end,
        task_date=case when patch?'date' then (patch->>'date')::date else task_date end,
        updated_at=clock_timestamp() where id=tid returning to_jsonb(admin_tasks.*) into v;
    else
      update public.employee_tasks set name=case when patch?'title' then patch->>'title' else name end,
        description=case when patch?'description' then patch->>'description' else description end,
        status=case when patch?'status' then patch->>'status' else status end,
        priority=case when patch?'priority' then patch->>'priority' else priority end,
        delivery_date=case when patch?'date' then (patch->>'date')::date else delivery_date end,
        delivered_at=case when patch->>'status'='finalizado' then now() when patch?'status' and patch->>'status'<>'finalizado' then null else delivered_at end,
        updated_at=clock_timestamp() where id=tid returning to_jsonb(employee_tasks.*) into v;
    end if;
  else
    v_title:=trim(a->>'title');
    if v_title is null or v_title='' or length(v_title)>500 then raise exception 'Título no válido.' using errcode='22023'; end if;
    if src='project' then
      select ph.project_id into pid from public.project_sections s join public.project_phases ph on ph.id=s.phase_id where s.id=(a->>'section_id')::uuid;
      if not is_staff or pid is null or not public.can_access_project(pid) then raise exception 'No puedes crear tareas en esta sección.' using errcode='42501'; end if;
      if a->>'project_id' is not null and (a->>'project_id')::uuid<>pid then raise exception 'La sección no pertenece al proyecto indicado.' using errcode='22023'; end if;
      if a->>'assignee_id' is not null and not exists(select 1 from public.profiles where id=(a->>'assignee_id')::uuid and is_active is distinct from false and role in ('admin','owner','client')) then raise exception 'Responsable no disponible.' using errcode='22023'; end if;
      insert into public.project_tasks(section_id,title,description,task_type,priority,assignee_id,due_date,created_by)
        values((a->>'section_id')::uuid,v_title,a->>'description','nexa',coalesce(a->>'priority','medium')::public.task_priority,(a->>'assignee_id')::uuid,(a->>'date')::date,u)
        returning to_jsonb(project_tasks.*),id into v,tid;
    elsif src='agenda' then
      if not is_staff then raise exception 'La agenda personal requiere acceso administrativo.' using errcode='42501'; end if;
      pid:=(a->>'project_id')::uuid;
      if pid is not null and not public.can_access_project(pid) then raise exception 'Proyecto no autorizado.' using errcode='42501'; end if;
      if a->>'date' is null then raise exception 'Indica la fecha de la tarea de agenda.' using errcode='22023'; end if;
      insert into public.admin_tasks(admin_id,title,description,project_id,task_date,priority)
        values(u,v_title,a->>'description',pid,(a->>'date')::date,coalesce(a->>'priority','medium')::public.admin_task_priority)
        returning to_jsonb(admin_tasks.*),id into v,tid;
    else
      if not employee_manager then raise exception 'No tienes permiso para crear entregas del equipo.' using errcode='42501'; end if;
      pid:=(a->>'project_id')::uuid;
      -- Lock parent to serialize numbering, including concurrent MCP clients.
      perform 1 from public.employee_projects where id=pid for update;
      if not found then raise exception 'Proyecto del equipo no disponible.' using errcode='42501'; end if;
      insert into public.employee_tasks(project_id,number,name,description,priority,delivery_date,created_by)
        values(pid,(select coalesce(max(number),0)+1 from public.employee_tasks where project_id=pid),v_title,coalesce(a->>'description',''),coalesce(a->>'priority','media'),(a->>'date')::date,u)
        returning to_jsonb(employee_tasks.*),id into v,tid;
    end if;
  end if;
  v:=v||jsonb_build_object('source',src);
  insert into nexa_mcp_private.audit(connection_id,user_id,operation_id,action,source,task_id,request,before_value,after_value)
    values(c.id,u,operation,tool,src,tid,a,b,v);
  return v;
end;
$$;
revoke all on function nexa_mcp_private.gateway(text,jsonb) from public,anon,authenticated;
grant usage on schema nexa_mcp_private to service_role;
grant execute on function nexa_mcp_private.gateway(text,jsonb) to service_role;

-- Only the authenticated Edge Function service can reach the implementation.
create function public.nexa_mcp_gateway(p_action text,p_args jsonb)
returns jsonb language sql security invoker set search_path='' as $$
  select nexa_mcp_private.gateway(p_action,p_args);
$$;
revoke all on function public.nexa_mcp_gateway(text,jsonb) from public,anon,authenticated;
grant execute on function public.nexa_mcp_gateway(text,jsonb) to service_role;
