-- Execute as database administrator. All test records are rolled back.
-- Existing profile IDs are used only as authorization contexts; no profile
-- or existing financial record is changed or returned.
begin;
create temporary table nexa_finance_smoke (
    creator_id uuid,viewer_id uuid,book_id uuid default gen_random_uuid(),
    public_book_id uuid default gen_random_uuid(),account_id uuid,debt_id uuid,
    payment_id uuid,request_id uuid default gen_random_uuid()
) on commit drop;
insert into nexa_finance_smoke(creator_id,viewer_id)
select (select id from public.profiles where role='admin' and is_active limit 1),
    (select id from public.profiles where role='owner' and is_active limit 1);
grant select,update on nexa_finance_smoke to authenticated;
do $$ begin
    if exists(select 1 from nexa_finance_smoke where creator_id is null or viewer_id is null) then
        raise exception 'Two active administrator contexts are required for this test.';
    end if;
    if has_function_privilege('anon','public.finance_personal_mutate(uuid,text,jsonb,uuid)','execute')
       or has_function_privilege('anon','public.finance_personal_snapshot(uuid)','execute') then
        raise exception 'Anonymous execution must not be granted.';
    end if;
end $$;
select set_config('request.jwt.claim.sub',(select creator_id::text from nexa_finance_smoke),true);
select set_config('request.jwt.claims',(select jsonb_build_object('sub',creator_id,'role','authenticated')::text from nexa_finance_smoke),true);
set local role authenticated;
insert into public.finance_books(id,admin_id,name,book_type,visibility)
select book_id,creator_id,'__NEXA_ROLLBACK_CHECK_PRIVATE__','personal','private' from nexa_finance_smoke;
insert into public.finance_books(id,admin_id,name,book_type,visibility)
select public_book_id,creator_id,'__NEXA_ROLLBACK_CHECK_PUBLIC__','personal','public' from nexa_finance_smoke;
update nexa_finance_smoke set account_id=(public.finance_personal_mutate(book_id,'account',
    jsonb_build_object('name','Test bank','account_type','bank','opening_balance',1000),gen_random_uuid())->>'id')::uuid;
select public.finance_personal_mutate(book_id,'account',
    jsonb_build_object('name','Test card','account_type','credit_card','opening_balance',0,'credit_limit',5000),gen_random_uuid()) from nexa_finance_smoke;
update nexa_finance_smoke set debt_id=(public.finance_personal_mutate(book_id,'debt',
    jsonb_build_object('name','Test debt','opening_balance',2000),gen_random_uuid())->>'id')::uuid;
update nexa_finance_smoke set payment_id=(public.finance_personal_mutate(book_id,'payment',
    jsonb_build_object('account_id',account_id,'debt_id',debt_id,'principal_amount',200,'interest_amount',30,'fees_amount',10,'concept','Rollback test payment'),request_id)->>'id')::uuid;
select public.finance_personal_mutate(book_id,'payment',
    jsonb_build_object('account_id',account_id,'debt_id',debt_id,'principal_amount',200,'interest_amount',30,'fees_amount',10,'concept','Rollback test payment'),request_id) from nexa_finance_smoke;
do $$ declare s jsonb; begin
    s:=public.finance_personal_snapshot((select book_id from nexa_finance_smoke));
    if (s->>'total_money')::numeric<>760 or (s->>'total_debt')::numeric<>1800 then
        raise exception 'Payment, interest split, account balance or idempotency check failed.';
    end if;
end $$;
reset role;
select set_config('request.jwt.claim.sub',(select viewer_id::text from nexa_finance_smoke),true);
select set_config('request.jwt.claims',(select jsonb_build_object('sub',viewer_id,'role','authenticated')::text from nexa_finance_smoke),true);
set local role authenticated;
do $$ declare blocked boolean:=false; s jsonb; begin
    if exists(select 1 from public.finance_books where id=(select book_id from nexa_finance_smoke)) then
        raise exception 'CEO must not see another user private book.';
    end if;
    begin perform public.finance_personal_snapshot((select book_id from nexa_finance_smoke));
    exception when insufficient_privilege then blocked:=true; end;
    if not blocked then raise exception 'Private snapshot was not blocked.'; end if;
    s:=public.finance_personal_snapshot((select public_book_id from nexa_finance_smoke));
    if (s->>'total_money')::numeric<>0 then raise exception 'Public read-only snapshot failed.'; end if;
    blocked:=false;
    begin perform public.finance_personal_mutate((select public_book_id from nexa_finance_smoke),'account',
        jsonb_build_object('name','Not allowed','account_type','cash'),gen_random_uuid());
    exception when insufficient_privilege then blocked:=true; end;
    if not blocked then raise exception 'Public book write was not blocked.'; end if;
end $$;
reset role;
select set_config('request.jwt.claim.sub',(select creator_id::text from nexa_finance_smoke),true);
select set_config('request.jwt.claims',(select jsonb_build_object('sub',creator_id,'role','authenticated')::text from nexa_finance_smoke),true);
set local role authenticated;
select public.finance_personal_mutate(book_id,'reverse',jsonb_build_object('id',payment_id,'reason','Rollback test reversal'),gen_random_uuid()) from nexa_finance_smoke;
do $$ declare s jsonb; begin
    s:=public.finance_personal_snapshot((select book_id from nexa_finance_smoke));
    if (s->>'total_money')::numeric<>1000 or (s->>'total_debt')::numeric<>2000 then
        raise exception 'Reversal did not restore account and debt balances.';
    end if;
end $$;
reset role;
rollback;
