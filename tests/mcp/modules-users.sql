begin;
do $$
declare u uuid;adm uuid;cl uuid:=gen_random_uuid();c jsonb;r jsonb;old_version text;denied boolean;
begin
 select id into u from public.profiles where role='owner'and is_active limit 1;
 select id,updated_at::text into adm,old_version from public.profiles where role='admin'and is_active limit 1;
 insert into nexa_mcp_private.clients(id,name,redirect_uris)values(cl,'User permission rollback','[]');
 insert into nexa_mcp_private.connections(user_id,client_id,scopes,resource,access_hash,refresh_hash)values(u,cl,array['tasks:read','users:read','users:write'],'https://www.nexaorigin.com/mcp','users-access','users-refresh');
 c:=jsonb_build_object('token_hash','users-access','resource','https://www.nexaorigin.com/mcp');
 perform public.nexa_mcp_gateway('tool',c||jsonb_build_object('tool','listar_usuarios','input','{}'::jsonb));
 denied:=false;begin perform public.nexa_mcp_gateway('tool',c||jsonb_build_object('tool','actualizar_acceso_usuario','input',jsonb_build_object('operation_id',gen_random_uuid(),'user_id',u,'confirm',true,'expected_updated_at',old_version,'is_active',false)));exception when insufficient_privilege then denied:=true;end;
 if not denied then raise exception 'Owner can disable self';end if;
 r:=public.nexa_mcp_gateway('tool',c||jsonb_build_object('tool','actualizar_acceso_usuario','input',jsonb_build_object('operation_id',gen_random_uuid(),'user_id',adm,'confirm',true,'expected_updated_at',old_version,'project_access_mode','own','permissions',jsonb_build_array('projects.view_own'))));
 if r->>'project_access_mode'<>'own'then raise exception 'Permission update failed';end if;
 update nexa_mcp_private.connections set user_id=adm where access_hash='users-access';
 denied:=false;begin perform public.nexa_mcp_gateway('tool',c||jsonb_build_object('tool','listar_usuarios','input','{}'::jsonb));exception when insufficient_privilege then denied:=true;end;
 if not denied then raise exception 'Non-owner accessed users';end if;
 update nexa_mcp_private.connections set user_id=u where access_hash='users-access';
 select updated_at::text into old_version from public.profiles where id=adm;
 insert into nexa_mcp_private.connections(user_id,client_id,scopes,resource,access_hash,refresh_hash)values(adm,cl,array['tasks:read'],'https://www.nexaorigin.com/mcp','revoked-admin-test','revoked-admin-refresh');
 r:=public.nexa_mcp_gateway('tool',c||jsonb_build_object('tool','actualizar_acceso_usuario','input',jsonb_build_object('operation_id',gen_random_uuid(),'user_id',adm,'confirm',true,'expected_updated_at',old_version,'is_active',false)));
 if(r->>'is_active')::boolean is distinct from false then raise exception 'Deactivation failed';end if;
 denied:=false;begin perform public.nexa_mcp_gateway('authenticate',jsonb_build_object('token_hash','revoked-admin-test','resource','https://www.nexaorigin.com/mcp'));exception when invalid_authorization_specification then denied:=true;end;
 if not denied then raise exception 'Deactivated user retained MCP access';end if;
end $$;
rollback;
select 'Owner-only administration, self-protection, permission changes passed; rolled back'result;
