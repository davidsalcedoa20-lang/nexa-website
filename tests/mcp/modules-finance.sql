begin;
do $$
declare u uuid;other_user uuid;cl uuid:=gen_random_uuid();c jsonb;r jsonb;book uuid;acc uuid;debt uuid;denied boolean;business uuid;loan uuid;
begin
 select id into u from public.profiles where role='owner'and is_active limit 1;
 select id into other_user from public.profiles where role='admin'and is_active limit 1;
 insert into nexa_mcp_private.clients(id,name,redirect_uris)values(cl,'Finance rollback','[]');
 insert into nexa_mcp_private.connections(user_id,client_id,scopes,resource,access_hash,refresh_hash)values(u,cl,array['tasks:read','finance:read','finance:write','reports:read'],'https://www.nexaorigin.com/mcp','finance-access','finance-refresh');
 c:=jsonb_build_object('token_hash','finance-access','resource','https://www.nexaorigin.com/mcp');
 r:=public.nexa_mcp_gateway('tool',c||jsonb_build_object('tool','crear_contabilidad','input',jsonb_build_object('operation_id',gen_random_uuid(),'name','ROLLBACK PERSONAL')));book:=(r->>'id')::uuid;
 r:=public.nexa_mcp_gateway('tool',c||jsonb_build_object('tool','registrar_finanzas_personales','input',jsonb_build_object('operation_id',gen_random_uuid(),'book_id',book,'action','account','data',jsonb_build_object('name','Test bank','account_type','bank','opening_balance',1000))));acc:=(r->>'id')::uuid;
 r:=public.nexa_mcp_gateway('tool',c||jsonb_build_object('tool','registrar_finanzas_personales','input',jsonb_build_object('operation_id',gen_random_uuid(),'book_id',book,'action','debt','data',jsonb_build_object('name','Test debt','opening_balance',2000))));debt:=(r->>'id')::uuid;
 perform public.nexa_mcp_gateway('tool',c||jsonb_build_object('tool','registrar_finanzas_personales','input',jsonb_build_object('operation_id',gen_random_uuid(),'book_id',book,'action','payment','data',jsonb_build_object('account_id',acc,'debt_id',debt,'principal_amount',200,'interest_amount',20,'concept','Test variable payment'))));
 r:=public.nexa_mcp_gateway('tool',c||jsonb_build_object('tool','consultar_finanzas','input',jsonb_build_object('book_id',book)));
 if(r->>'total_money')::numeric<>780 or(r->>'total_debt')::numeric<>1800 then raise exception 'Personal payment totals failed';end if;
 insert into public.finance_books(admin_id,name,book_type,visibility)values(other_user,'OTHER PRIVATE','personal','private')returning id into book;
 denied:=false;begin perform public.nexa_mcp_gateway('tool',c||jsonb_build_object('tool','consultar_finanzas','input',jsonb_build_object('book_id',book)));exception when insufficient_privilege then denied:=true;end;
 if not denied then raise exception 'CEO accessed another private book';end if;
 r:=public.nexa_mcp_gateway('tool',c||jsonb_build_object('tool','crear_contabilidad','input',jsonb_build_object('operation_id',gen_random_uuid(),'name','ROLLBACK BUSINESS','book_type','business')));business:=(r->>'id')::uuid;
 perform public.nexa_mcp_gateway('tool',c||jsonb_build_object('tool','registrar_movimiento_empresarial','input',jsonb_build_object('operation_id',gen_random_uuid(),'book_id',business,'kind','income','amount',500,'concept','Test income')));
 r:=public.nexa_mcp_gateway('tool',c||jsonb_build_object('tool','consultar_finanzas','input',jsonb_build_object('book_id',business)));
 if(r->>'balance')::numeric<>500 then raise exception 'Business totals failed';end if;
 r:=public.nexa_mcp_gateway('tool',c||jsonb_build_object('tool','registrar_movimiento_empresarial','input',jsonb_build_object('operation_id',gen_random_uuid(),'book_id',business,'kind','loan','amount',1000,'concept','Test loan')));loan:=(r->>'id')::uuid;
 r:=public.nexa_mcp_gateway('tool',c||jsonb_build_object('tool','registrar_movimiento_empresarial','input',jsonb_build_object('operation_id',gen_random_uuid(),'book_id',business,'kind','loan_payment','loan_id',loan,'amount',150,'concept','Test abono')));
 if(r->>'paid_amount')::numeric<>150 then raise exception 'Business loan payment failed';end if;
 perform public.nexa_mcp_gateway('tool',c||jsonb_build_object('tool','generar_informe','input','{}'::jsonb));
end $$;
rollback;
select 'Personal finance, variable payments, business entries, private exclusion and reports passed; rolled back'result;
