-- Show only this user's last active grant for this exact registered client.
-- This does not update connections or grant/revoke any permissions.
do $$
declare
 definition text:=pg_get_functiondef('nexa_mcp_private.gateway(text,jsonb)'::regprocedure);
 previous_line text:=$line$return jsonb_build_object('client_name',cl.name,'redirect_uri',p_args->>'redirect_uri','user_name',(select full_name from public.profiles where id=u));$line$;
 replacement text:=$line$return jsonb_build_object('client_name',cl.name,'redirect_uri',p_args->>'redirect_uri','user_name',(select full_name from public.profiles where id=u),
   'previous_scopes',coalesce((select to_jsonb(conn.scopes) from nexa_mcp_private.connections conn
     where conn.user_id=u and conn.client_id=cl.id and conn.revoked_at is null and conn.expires_at>now()
     order by conn.created_at desc,conn.id limit 1),'[]'::jsonb));$line$;
begin
 if position(previous_line in definition)=0 then raise exception 'Expected consent inspection response not found';end if;
 execute replace(definition,previous_line,replacement);
end $$;
