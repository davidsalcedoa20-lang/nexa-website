-- Run against Nexa inside a transaction. All fixture records are rolled back.
begin;
do $$
declare
 u uuid; other_user uuid; client uuid:=gen_random_uuid(); task uuid; conn uuid;
 c jsonb; r jsonb; op uuid:=gen_random_uuid(); input jsonb; denied boolean;
begin
 select id into u from public.profiles where role in ('admin','owner') and is_active is distinct from false order by (role='owner') desc limit 1;
 select id into other_user from public.profiles where id<>u and role in ('admin','owner') and is_active is distinct from false limit 1;
 if u is null or other_user is null then raise exception 'Requires two active staff fixtures'; end if;
 perform public.nexa_mcp_gateway('register',jsonb_build_object('client_id',client,'client_name','MCP rollback test','redirect_uris',jsonb_build_array('https://chatgpt.com/test')));
 perform public.nexa_mcp_gateway('approve',jsonb_build_object('user_id',u,'client_id',client,'redirect_uri','https://chatgpt.com/test','challenge','test-challenge','code_hash','test-code','scopes',jsonb_build_array('tasks:read','tasks:write'),'resource','https://www.nexaorigin.com/mcp'));
 r:=public.nexa_mcp_gateway('exchange',jsonb_build_object('client_id',client,'redirect_uri','https://chatgpt.com/test','challenge','wrong','code_hash','test-code','access_hash','test-access','refresh_hash','test-refresh','resource','https://www.nexaorigin.com/mcp'));
 if r->>'error'<>'invalid_grant' then raise exception 'PKCE mismatch was accepted'; end if;
 r:=public.nexa_mcp_gateway('exchange',jsonb_build_object('client_id',client,'redirect_uri','https://chatgpt.com/test','challenge','test-challenge','code_hash','test-code','access_hash','test-access','refresh_hash','test-refresh','resource','https://www.nexaorigin.com/mcp'));
 if r ? 'error' then raise exception 'Valid exchange failed: %',r; end if;
 r:=public.nexa_mcp_gateway('exchange',jsonb_build_object('client_id',client,'redirect_uri','https://chatgpt.com/test','challenge','test-challenge','code_hash','test-code','access_hash','another-access','refresh_hash','another-refresh','resource','https://www.nexaorigin.com/mcp'));
 if r->>'error'<>'invalid_grant' then raise exception 'Code replay accepted'; end if;
 c:=jsonb_build_object('token_hash','test-access','resource','https://www.nexaorigin.com/mcp');
 r:=public.nexa_mcp_gateway('authenticate',c); conn:=(r->>'id')::uuid;
 perform public.nexa_mcp_gateway('tool',c||jsonb_build_object('tool','buscar_tareas','input','{}'::jsonb));
 perform public.nexa_mcp_gateway('tool',c||jsonb_build_object('tool','buscar_proyectos','input','{}'::jsonb));
 perform public.nexa_mcp_gateway('tool',c||jsonb_build_object('tool','buscar_proyectos','input',jsonb_build_object('source','employee')));
 perform public.nexa_mcp_gateway('tool',c||jsonb_build_object('tool','buscar_responsables','input','{}'::jsonb));
 perform public.nexa_mcp_gateway('connections',jsonb_build_object('user_id',u));
 input:=jsonb_build_object('source','agenda','title','MCP rollback test','date','2026-12-02','operation_id',op);
 r:=public.nexa_mcp_gateway('tool',c||jsonb_build_object('tool','crear_tarea','input',input)); task:=(r->>'id')::uuid;
 if (r->>'admin_id')::uuid<>u then raise exception 'Wrong owner'; end if;
 if public.nexa_mcp_gateway('tool',c||jsonb_build_object('tool','crear_tarea','input',input))->>'id'<>task::text then raise exception 'Retry was not idempotent'; end if;
 denied:=false; begin perform public.nexa_mcp_gateway('tool',c||jsonb_build_object('tool','crear_tarea','input',input||jsonb_build_object('title','different'))); exception when invalid_parameter_value then denied:=true; end;
 if not denied then raise exception 'Operation reuse with different payload accepted'; end if;
 input:=jsonb_build_object('source','agenda','task_id',task,'operation_id',gen_random_uuid(),'expected_updated_at',r->>'updated_at','patch',jsonb_build_object('status','completed'));
 r:=public.nexa_mcp_gateway('tool',c||jsonb_build_object('tool','actualizar_tarea','input',input));
 if r->>'status'<>'completed' then raise exception 'Update failed'; end if;
 denied:=false; begin perform public.nexa_mcp_gateway('tool',c||jsonb_build_object('tool','actualizar_tarea','input',input||jsonb_build_object('operation_id',gen_random_uuid(),'expected_updated_at','2000-01-01T00:00:00Z'))); exception when invalid_parameter_value then denied:=true; end;
 if not denied then raise exception 'Stale update accepted'; end if;
 insert into public.admin_tasks(admin_id,title,task_date) values(other_user,'Other private agenda test','2026-12-02') returning id into task;
 denied:=false; begin perform public.nexa_mcp_gateway('tool',c||jsonb_build_object('tool','obtener_tarea','input',jsonb_build_object('source','agenda','task_id',task))); exception when insufficient_privilege then denied:=true; end;
 if not denied then raise exception 'Other private agenda visible'; end if;
 update nexa_mcp_private.connections set scopes=array['tasks:read'] where id=conn;
 denied:=false; begin perform public.nexa_mcp_gateway('tool',c||jsonb_build_object('tool','crear_tarea','input',jsonb_build_object('source','agenda','title','blocked','date','2026-12-02','operation_id',gen_random_uuid()))); exception when insufficient_privilege then denied:=true; end;
 if not denied then raise exception 'Read-only connection wrote data'; end if;
 r:=public.nexa_mcp_gateway('refresh',jsonb_build_object('client_id',client,'resource','https://www.nexaorigin.com/mcp','old_hash','test-refresh','access_hash','rotated-access','refresh_hash','rotated-refresh'));
 if r ? 'error' then raise exception 'Refresh failed'; end if;
 denied:=false; begin perform public.nexa_mcp_gateway('authenticate',c); exception when invalid_authorization_specification then denied:=true; end;
 if not denied then raise exception 'Old access token still works'; end if;
 r:=public.nexa_mcp_gateway('refresh',jsonb_build_object('client_id',client,'resource','https://www.nexaorigin.com/mcp','old_hash','test-refresh','access_hash','replay-access','refresh_hash','replay-refresh'));
 if r->>'error'<>'invalid_grant' then raise exception 'Refresh replay accepted'; end if;
 denied:=false; begin perform public.nexa_mcp_gateway('authenticate',jsonb_build_object('token_hash','rotated-access','resource','https://www.nexaorigin.com/mcp')); exception when invalid_authorization_specification then denied:=true; end;
 if not denied then raise exception 'Refresh reuse did not revoke connection'; end if;
 if has_function_privilege('anon','public.nexa_mcp_gateway(text,jsonb)','execute') or has_function_privilege('authenticated','public.nexa_mcp_gateway(text,jsonb)','execute') then raise exception 'Browser can invoke privileged gateway'; end if;
 if (select count(*) from nexa_mcp_private.audit where connection_id=conn)<>2 then raise exception 'Audit history inconsistent'; end if;
end $$;
do $$
declare
 u uuid; client uuid:=gen_random_uuid(); c jsonb; r jsonb; section uuid; project uuid; task uuid;
begin
 select id into u from public.profiles where role='owner' and is_active is distinct from false limit 1;
 if u is null then raise exception 'Requires active owner authorization context'; end if;
 insert into nexa_mcp_private.clients(id,name,redirect_uris) values(client,'MCP task sources rollback test','[]');
 insert into nexa_mcp_private.connections(user_id,client_id,scopes,resource,access_hash,refresh_hash)
 values(u,client,array['tasks:read','tasks:write'],'https://www.nexaorigin.com/mcp','source-test-access','source-test-refresh');
 c:=jsonb_build_object('token_hash','source-test-access','resource','https://www.nexaorigin.com/mcp');
 select s.id into section from public.project_sections s join public.project_phases p on p.id=s.phase_id limit 1;
 if section is not null then
   r:=public.nexa_mcp_gateway('tool',c||jsonb_build_object('tool','crear_tarea','input',jsonb_build_object('source','project','section_id',section,'title','MCP project rollback test','operation_id',gen_random_uuid())));
   task:=(r->>'id')::uuid;
   r:=public.nexa_mcp_gateway('tool',c||jsonb_build_object('tool','actualizar_tarea','input',jsonb_build_object('source','project','task_id',task,'operation_id',gen_random_uuid(),'expected_updated_at',r->>'updated_at','patch',jsonb_build_object('status','in_progress','priority','high','date','2026-12-03'))));
   if r->>'status'<>'in_progress' or r->>'priority'<>'high' then raise exception 'Project task update failed'; end if;
 end if;
 select id into project from public.employee_projects limit 1;
 if project is not null then
   r:=public.nexa_mcp_gateway('tool',c||jsonb_build_object('tool','crear_tarea','input',jsonb_build_object('source','employee','project_id',project,'title','MCP employee rollback test','operation_id',gen_random_uuid())));
   task:=(r->>'id')::uuid;
   r:=public.nexa_mcp_gateway('tool',c||jsonb_build_object('tool','actualizar_tarea','input',jsonb_build_object('source','employee','task_id',task,'operation_id',gen_random_uuid(),'expected_updated_at',r->>'updated_at','patch',jsonb_build_object('status','en_progreso','priority','alta','date','2026-12-03'))));
   if r->>'status'<>'en_progreso' or r->>'priority'<>'alta' then raise exception 'Employee task update failed'; end if;
 end if;
end $$;
rollback;
select 'OAuth, isolation, idempotency, conflict detection, read-only, rotation, replay and privilege checks passed; fixtures rolled back' as result;
