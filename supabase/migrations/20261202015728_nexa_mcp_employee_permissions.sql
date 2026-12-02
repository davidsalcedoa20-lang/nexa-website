-- Match the existing employee self-update trigger: descriptions belong to
-- management; employees can update task progress through this connector.
do $$
declare
  definition text := pg_get_functiondef('nexa_mcp_private.gateway(text,jsonb)'::regprocedure);
  old_rule text := $rule$if src='employee' and not employee_manager and (patch - 'status' - 'description') <> '{}'::jsonb then raise exception 'Solo puedes actualizar el avance y la descripción de tus entregas.' using errcode='42501'; end if;$rule$;
  new_rule text := $rule$if src='employee' and not employee_manager and (patch - 'status') <> '{}'::jsonb then raise exception 'Solo puedes actualizar el estado de tus entregas.' using errcode='42501'; end if;$rule$;
begin
  if position(old_rule in definition)=0 then raise exception 'Expected MCP employee permission rule not found'; end if;
  execute replace(definition,old_rule,new_rule);
end $$;
