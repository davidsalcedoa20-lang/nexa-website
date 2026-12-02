begin;
do $$
declare u uuid;cl uuid:=gen_random_uuid(); c jsonb; r jsonb; w uuid; pid uuid; op uuid:=gen_random_uuid(); denied boolean; project_version text;
begin
 select id into u from public.profiles where role='owner' and is_active limit 1;
 select id into w from public.workspaces limit 1;
 insert into nexa_mcp_private.clients(id,name,redirect_uris) values(cl,'Modules rollback test','[]');
 insert into nexa_mcp_private.connections(user_id,client_id,scopes,resource,access_hash,refresh_hash) values(u,cl,array['tasks:read'],'https://www.nexaorigin.com/mcp','modules-access','modules-refresh');
 c:=jsonb_build_object('token_hash','modules-access','resource','https://www.nexaorigin.com/mcp');
 denied:=false; begin perform public.nexa_mcp_gateway('tool',c||jsonb_build_object('tool','buscar_clientes','input','{}'::jsonb)); exception when insufficient_privilege then denied:=true; end;
 if not denied then raise exception 'Old connection gained new scope'; end if;
 update nexa_mcp_private.connections set scopes=array['tasks:read','clients:read','projects:read','projects:write'] where access_hash='modules-access';
 perform public.nexa_mcp_gateway('tool',c||jsonb_build_object('tool','buscar_clientes','input','{}'::jsonb));
 r:=public.nexa_mcp_gateway('tool',c||jsonb_build_object('tool','crear_proyecto','input',jsonb_build_object('workspace_id',w,'name','MCP MODULE ROLLBACK','operation_id',op)));
 pid:=(r->>'id')::uuid;
 project_version:=r->>'updated_at';
 if not exists(select 1 from public.project_timeline_stages where project_id=pid) then raise exception 'Project template missing'; end if;
 if public.nexa_mcp_gateway('tool',c||jsonb_build_object('tool','crear_proyecto','input',jsonb_build_object('workspace_id',w,'name','MCP MODULE ROLLBACK','operation_id',op)))->>'id'<>pid::text then raise exception 'Project duplicated'; end if;
 perform public.nexa_mcp_gateway('tool',c||jsonb_build_object('tool','crear_seccion_proyecto','input',jsonb_build_object('project_id',pid,'name','Work','phase_name','Production','operation_id',gen_random_uuid())));
 r:=public.nexa_mcp_gateway('tool',c||jsonb_build_object('tool','obtener_proyecto','input',jsonb_build_object('project_id',pid)));
 if jsonb_array_length(r->'phases')=0 then raise exception 'Project task structure missing';end if;
 r:=public.nexa_mcp_gateway('tool',c||jsonb_build_object('tool','actualizar_proyecto','input',jsonb_build_object('project_id',pid,'operation_id',gen_random_uuid(),'expected_updated_at',r->>'updated_at','patch',jsonb_build_object('status','in_progress'))));
 if r->>'status'<>'in_progress' then raise exception 'Project update failed'; end if;
 denied:=false; begin perform public.nexa_mcp_gateway('tool',c||jsonb_build_object('tool','actualizar_proyecto','input',jsonb_build_object('project_id',pid,'operation_id',gen_random_uuid(),'expected_updated_at','2000-01-01','patch',jsonb_build_object('status','completed')))); exception when invalid_parameter_value then denied:=true; end;
 if not denied then raise exception 'Stale project update accepted'; end if;
end $$;
rollback;
select 'Module 1: granular scopes, clients, project template, edits, retries and conflicts passed; rolled back' result;
