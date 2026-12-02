begin;
do $$
declare u uuid;other_user uuid;app uuid:=gen_random_uuid();other_app uuid:=gen_random_uuid();empty_app uuid:=gen_random_uuid();r jsonb;expected jsonb:='["tasks:read","tasks:write","finance:read","finance:write"]';
begin
 select id into u from public.profiles where role='owner'and is_active limit 1;
 select id into other_user from public.profiles where role='admin'and is_active limit 1;
 insert into nexa_mcp_private.clients(id,name,redirect_uris)values(app,'Same display name','["https://example.invalid/callback"]'),(other_app,'Same display name','["https://example.invalid/callback"]'),(empty_app,'Same display name','["https://example.invalid/callback"]');
 insert into nexa_mcp_private.connections(user_id,client_id,scopes,resource,access_hash,refresh_hash,created_at)values
 (u,app,array['tasks:read','tasks:write','finance:read','finance:write'],'https://www.nexaorigin.com/mcp','saved-consent-a','saved-consent-ar',now()-interval'1 minute'),
 (other_user,app,array['tasks:read','users:read','users:write'],'https://www.nexaorigin.com/mcp','saved-consent-b','saved-consent-br',now()),
 (u,other_app,array['tasks:read'],'https://www.nexaorigin.com/mcp','saved-consent-c','saved-consent-cr',now()),
 (u,app,array['tasks:read','documents:read'],'https://www.nexaorigin.com/mcp','saved-consent-revoked','saved-consent-revoked-r',now()),
 (u,app,array['tasks:read','team:read'],'https://www.nexaorigin.com/mcp','saved-consent-expired','saved-consent-expired-r',now());
 update nexa_mcp_private.connections set revoked_at=now()where access_hash='saved-consent-revoked';
 update nexa_mcp_private.connections set expires_at=now()-interval'1 second'where access_hash='saved-consent-expired';
 r:=public.nexa_mcp_gateway('inspect',jsonb_build_object('user_id',u,'client_id',app,'redirect_uri','https://example.invalid/callback'));
 if r->'previous_scopes'<>expected then raise exception 'Saved consent was lost or another user grant was returned: %',r->'previous_scopes';end if;
 r:=public.nexa_mcp_gateway('inspect',jsonb_build_object('user_id',u,'client_id',other_app,'redirect_uri','https://example.invalid/callback'));
 if r->'previous_scopes'<>'["tasks:read"]'::jsonb then raise exception 'Different client inherited permissions';end if;
 r:=public.nexa_mcp_gateway('inspect',jsonb_build_object('user_id',u,'client_id',empty_app,'redirect_uri','https://example.invalid/callback'));
 if r->'previous_scopes'<>'[]'::jsonb then raise exception 'New client inherited permissions';end if;
end $$;
rollback;
select 'Saved consent retained; other users, different clients, revoked and expired grants excluded; rolled back' result;
