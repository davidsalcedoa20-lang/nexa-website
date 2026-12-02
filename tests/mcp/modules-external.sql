begin;
do $$
declare u uuid;cl uuid:=gen_random_uuid();c jsonb;r jsonb;op uuid:=gen_random_uuid();job uuid;payload jsonb;denied boolean;
begin
 select id into u from public.profiles where role='owner'and is_active limit 1;
 insert into nexa_mcp_private.clients(id,name,redirect_uris)values(cl,'External reservation rollback','["https://example.invalid/callback"]');
 insert into nexa_mcp_private.connections(user_id,client_id,scopes,resource,access_hash,refresh_hash)values(u,cl,array['tasks:read','calendar:read','calendar:write','reports:read'],'https://www.nexaorigin.com/mcp','external-access','external-refresh');
 c:=jsonb_build_object('token_hash','external-access','resource','https://www.nexaorigin.com/mcp');
 payload:=jsonb_build_object('operation_id',op,'calendar_id','primary','event',jsonb_build_object('title','No external call test'));
 r:=public.nexa_mcp_gateway('tool',c||jsonb_build_object('tool','crear_evento_google','input',payload));
 if(r->>'_external')::boolean is distinct from true then raise exception 'Missing external handoff';end if;job:=(r->'context'->>'job_id')::uuid;
 denied:=false;begin perform public.nexa_mcp_gateway('tool',c||jsonb_build_object('tool','crear_evento_google','input',payload));exception when invalid_parameter_value then denied:=true;end;
 if not denied then raise exception 'Concurrent provider operation was allowed';end if;
 perform public.nexa_mcp_gateway('external_complete',c||jsonb_build_object('job_id',job,'result',jsonb_build_object('id','provider-test-id')));
 r:=public.nexa_mcp_gateway('tool',c||jsonb_build_object('tool','crear_evento_google','input',payload));
 if r->>'id'<>'provider-test-id'then raise exception 'External retry did not return original result';end if;
 r:=public.nexa_mcp_gateway('tool',c||jsonb_build_object('tool','estado_operacion','input',jsonb_build_object('operation_id',op)));
 if r->>'status'<>'completed'then raise exception 'External status lookup failed';end if;
 -- New OAuth permission is consented explicitly; existing connection scopes do not change.
 perform public.nexa_mcp_gateway('approve',jsonb_build_object('user_id',u,'client_id',cl,'redirect_uri','https://example.invalid/callback','scopes',jsonb_build_array('tasks:read','finance:read'),'code_hash','new-scope-code','challenge','test','resource','https://www.nexaorigin.com/mcp'));
end $$;
rollback;
select 'External reservations, concurrent suppression, committed replay and operation state passed; rolled back'result;
