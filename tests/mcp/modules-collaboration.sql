begin;
do $$
declare u uuid; cl uuid:=gen_random_uuid(); c jsonb; pid uuid;tid uuid;r jsonb;event uuid;doc uuid;denied boolean;
begin
 select id into u from public.profiles where role='owner' and is_active limit 1;
 select id into pid from public.projects limit 1; select t.id into tid from public.project_tasks t join public.project_sections s on s.id=t.section_id join public.project_phases ph on ph.id=s.phase_id where ph.project_id=pid limit 1;
 insert into nexa_mcp_private.clients(id,name,redirect_uris)values(cl,'Collaboration rollback','[]');
 insert into nexa_mcp_private.connections(user_id,client_id,scopes,resource,access_hash,refresh_hash)values(u,cl,array['tasks:read','calendar:read','calendar:write','team:read','team:write','documents:read','documents:write'],'https://www.nexaorigin.com/mcp','collab-access','collab-refresh');
 c:=jsonb_build_object('token_hash','collab-access','resource','https://www.nexaorigin.com/mcp');
 r:=public.nexa_mcp_gateway('tool',c||jsonb_build_object('tool','crear_evento_hub','input',jsonb_build_object('operation_id',gen_random_uuid(),'project_id',pid,'title','ROLLBACK EVENT','start_date','2026-12-10T10:00:00-05:00','end_date','2026-12-10T11:00:00-05:00')));event:=(r->>'id')::uuid;
 r:=public.nexa_mcp_gateway('tool',c||jsonb_build_object('tool','actualizar_evento_hub','input',jsonb_build_object('operation_id',gen_random_uuid(),'event_id',event,'expected_updated_at',r->>'updated_at','patch',jsonb_build_object('status','cancelled'))));
 if r->>'status'<>'cancelled' then raise exception 'Event cancellation failed';end if;
 perform public.nexa_mcp_gateway('tool',c||jsonb_build_object('tool','listar_eventos_hub','input',jsonb_build_object('from','2026-12-01','to','2026-12-31')));
 perform public.nexa_mcp_gateway('tool',c||jsonb_build_object('tool','consultar_equipo','input','{}'::jsonb));
 if tid is not null then
 r:=public.nexa_mcp_gateway('tool',c||jsonb_build_object('tool','agregar_comentario','input',jsonb_build_object('operation_id',gen_random_uuid(),'source','project','task_id',tid,'body','ROLLBACK COMMENT')));
 if r->>'body'<>'ROLLBACK COMMENT' then raise exception 'Comment creation failed';end if;
 perform public.nexa_mcp_gateway('tool',c||jsonb_build_object('tool','listar_comentarios','input',jsonb_build_object('source','project','task_id',tid)));
 end if;
 r:=public.nexa_mcp_gateway('tool',c||jsonb_build_object('tool','registrar_documento','input',jsonb_build_object('operation_id',gen_random_uuid(),'project_id',pid,'title','ROLLBACK DOCUMENT','external_link','https://example.invalid/document')));doc:=(r->>'id')::uuid;
 r:=public.nexa_mcp_gateway('tool',c||jsonb_build_object('tool','actualizar_documento','input',jsonb_build_object('operation_id',gen_random_uuid(),'project_id',pid,'document_id',doc,'expected_updated_at',r->>'updated_at','patch',jsonb_build_object('notes','Updated'))));
 if r->>'notes'<>'Updated' then raise exception 'Document update failed';end if;
 perform public.nexa_mcp_gateway('tool',c||jsonb_build_object('tool','listar_documentos','input',jsonb_build_object('project_id',pid)));
 denied:=false;begin perform public.nexa_mcp_gateway('tool',c||jsonb_build_object('tool','registrar_documento','input',jsonb_build_object('operation_id',gen_random_uuid(),'project_id',pid,'title','Invalid','external_link','javascript:alert(1)')));exception when invalid_parameter_value then denied:=true;end;
 if not denied then raise exception 'Unsafe link accepted';end if;
end $$;
rollback;
select 'Calendar, comments, workload and linked documents passed; rolled back' result;
