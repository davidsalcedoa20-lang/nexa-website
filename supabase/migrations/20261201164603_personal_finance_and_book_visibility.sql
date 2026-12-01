-- Personal finances: immutable payment history, actual account balances and
-- explicit privacy. Existing books retain their previous access mode.
alter table public.finance_books add column book_type text not null default 'business'
    check (book_type in ('business','personal'));
alter table public.finance_books add column visibility text not null default 'legacy';
alter table public.finance_books alter column visibility set default 'private';
alter table public.finance_books add constraint finance_books_visibility_check
    check (visibility in ('private','public','legacy'));

create schema if not exists nexa_finance_private;
revoke all on schema nexa_finance_private from public,anon;
grant usage on schema nexa_finance_private to authenticated;

create function nexa_finance_private.can_read_book(p_book_id uuid)
returns boolean language sql stable security definer set search_path = '' as $$
    select auth.uid() is not null and public.is_admin() and exists (
        select 1 from public.finance_books b where b.id=p_book_id and (
            b.admin_id=auth.uid() or b.visibility='public' or
            (b.visibility='legacy' and (public.is_owner() or exists (
                select 1 from public.finance_book_shares s
                where s.book_id=b.id and s.user_id=auth.uid()
            )))
        )
    );
$$;
create function nexa_finance_private.can_write_book(p_book_id uuid)
returns boolean language sql stable security definer set search_path = '' as $$
    select auth.uid() is not null and public.is_admin() and exists (
        select 1 from public.finance_books b where b.id=p_book_id and
        (b.admin_id=auth.uid() or (b.visibility='legacy' and public.is_owner()))
    );
$$;
revoke all on function nexa_finance_private.can_read_book(uuid) from public,anon;
revoke all on function nexa_finance_private.can_write_book(uuid) from public,anon;
grant execute on function nexa_finance_private.can_read_book(uuid),
    nexa_finance_private.can_write_book(uuid) to authenticated;

create or replace function public.can_access_finance_book(p_book_id uuid)
returns boolean language sql stable security invoker set search_path = '' as $$
    select nexa_finance_private.can_read_book(p_book_id);
$$;
create or replace function public.owns_finance_book(p_book_id uuid)
returns boolean language sql stable security invoker set search_path = '' as $$
    select nexa_finance_private.can_write_book(p_book_id);
$$;
revoke all on function public.can_access_finance_book(uuid),public.owns_finance_book(uuid) from public,anon;
grant execute on function public.can_access_finance_book(uuid),public.owns_finance_book(uuid) to authenticated;
drop policy finance_books_select_own on public.finance_books;
create policy finance_books_select_own on public.finance_books for select to authenticated
    using (public.is_admin() and (admin_id=auth.uid() or visibility='public'
        or (visibility='legacy' and public.can_access_finance_book(id))));

-- Prevent reassignment of an existing book and creation of new legacy books.
create function nexa_finance_private.guard_book() returns trigger
language plpgsql set search_path = '' as $$
begin
    if auth.uid() is not null then
        if tg_op='INSERT' and new.visibility='legacy' then
            raise exception 'Selecciona visibilidad pública o privada.';
        end if;
        if tg_op='UPDATE' and (new.admin_id<>old.admin_id or new.book_type<>old.book_type) then
            raise exception 'No se puede cambiar el propietario ni el tipo de una contabilidad existente.';
        end if;
        if tg_op='UPDATE' and old.book_type='personal' and new.currency<>old.currency then
            raise exception 'La moneda de una contabilidad personal no puede cambiarse después de crearla.';
        end if;
        if tg_op='UPDATE' and old.visibility<>'legacy' and new.visibility='legacy' then
            raise exception 'Selecciona visibilidad pública o privada.';
        end if;
    end if;
    return new;
end;
$$;
create trigger finance_guard_book before insert or update on public.finance_books
    for each row execute function nexa_finance_private.guard_book();

-- Public means read-only access for active administrators/partners, never anon.
do $$ declare t text; p record; begin
    foreach t in array array['finance_incomes','finance_expenses','finance_fixed_payments','finance_employees','finance_loans'] loop
        for p in select policyname from pg_policies where schemaname='public' and tablename=t loop
            execute format('drop policy %I on public.%I',p.policyname,t);
        end loop;
        execute format('create policy %I on public.%I for select to authenticated using (public.can_access_finance_book(book_id) and deleted_at is null)',t||'_read',t);
        execute format('create policy %I on public.%I for insert to authenticated with check (public.owns_finance_book(book_id))',t||'_insert',t);
        execute format('create policy %I on public.%I for update to authenticated using (public.owns_finance_book(book_id)) with check (public.owns_finance_book(book_id))',t||'_update',t);
        execute format('create policy %I on public.%I for delete to authenticated using (public.owns_finance_book(book_id))',t||'_delete',t);
    end loop;
end $$;
-- Manual sharing remains available only for pre-existing books.
drop policy finance_book_shares_select on public.finance_book_shares;
drop policy finance_book_shares_write on public.finance_book_shares;
create policy finance_book_shares_select on public.finance_book_shares for select to authenticated
    using (public.can_access_finance_book(book_id) and
        (user_id=auth.uid() or public.owns_finance_book(book_id)));
create policy finance_book_shares_write on public.finance_book_shares for all to authenticated
    using (public.owns_finance_book(book_id) and exists (
        select 1 from public.finance_books b where b.id=book_id and b.visibility='legacy'))
    with check (public.owns_finance_book(book_id) and exists (
        select 1 from public.finance_books b where b.id=book_id and b.visibility='legacy'));

create or replace function public.replace_finance_book_shares(p_book_id uuid,p_user_ids uuid[])
returns void language plpgsql security invoker set search_path = '' as $$
begin
    if not public.owns_finance_book(p_book_id) or not exists (
        select 1 from public.finance_books where id=p_book_id and visibility='legacy'
    ) then raise exception 'Usa la visibilidad pública o privada de esta contabilidad.' using errcode='42501'; end if;
    perform 1 from public.finance_books where id=p_book_id for update;
    if exists(select 1 from unnest(p_user_ids) as ids(profile_id) where not exists(
        select 1 from public.profiles p where p.id=ids.profile_id and p.role='admin' and p.is_active
    )) then raise exception 'Selecciona administradores activos.'; end if;
    delete from public.finance_book_shares where book_id=p_book_id;
    insert into public.finance_book_shares(book_id,user_id,created_by)
    select p_book_id,id,auth.uid() from (select distinct unnest(p_user_ids) as id) ids
    where id is not null and id<>(select admin_id from public.finance_books where id=p_book_id);
end;
$$;
revoke all on function public.replace_finance_book_shares(uuid,uuid[]) from public,anon;
grant execute on function public.replace_finance_book_shares(uuid,uuid[]) to authenticated;

-- Existing receipt metadata must follow its actual entry, not every book of
-- the same administrator. No existing attachment or storage object is deleted.
create function nexa_finance_private.entry_access(p_type text,p_id uuid,p_write boolean default false)
returns boolean language sql stable security definer set search_path = '' as $$
    select auth.uid() is not null and public.is_admin() and exists (
        select 1 from (
            select book_id,admin_id from public.finance_incomes where p_type='income' and id=p_id
            union all select book_id,admin_id from public.finance_expenses where p_type='expense' and id=p_id
        ) e where case when e.book_id is null then
            e.admin_id=auth.uid() or public.is_owner()
        when p_write then nexa_finance_private.can_write_book(e.book_id)
        else nexa_finance_private.can_read_book(e.book_id) end
    );
$$;
revoke all on function nexa_finance_private.entry_access(text,uuid,boolean) from public,anon;
grant execute on function nexa_finance_private.entry_access(text,uuid,boolean) to authenticated;
do $$ declare p record; begin
    for p in select policyname from pg_policies where schemaname='public' and tablename='finance_attachments' loop
        execute format('drop policy %I on public.finance_attachments',p.policyname);
    end loop;
end $$;
create policy finance_receipts_read on public.finance_attachments for select to authenticated
    using (deleted_at is null and nexa_finance_private.entry_access(entry_type,entry_id,false));
create policy finance_receipts_insert on public.finance_attachments for insert to authenticated
    with check (nexa_finance_private.entry_access(entry_type,entry_id,true));
create policy finance_receipts_update on public.finance_attachments for update to authenticated
    using (nexa_finance_private.entry_access(entry_type,entry_id,true))
    with check (nexa_finance_private.entry_access(entry_type,entry_id,true));
create policy finance_receipts_delete on public.finance_attachments for delete to authenticated
    using (nexa_finance_private.entry_access(entry_type,entry_id,true));

-- Old audit events may contain entry values in their JSON payloads.
create function nexa_finance_private.audit_access(p_admin uuid,p_type text,p_id uuid)
returns boolean language sql stable security definer set search_path = '' as $$
    select auth.uid() is not null and public.is_admin() and (
        p_admin=auth.uid() or case when p_type in ('income','expense')
        then nexa_finance_private.entry_access(p_type,p_id,false)
        else public.is_owner() and not exists (
            select 1 from public.finance_books b where b.admin_id=p_admin and b.visibility<>'legacy'
        ) end
    );
$$;
revoke all on function nexa_finance_private.audit_access(uuid,text,uuid) from public,anon;
grant execute on function nexa_finance_private.audit_access(uuid,text,uuid) to authenticated;
drop policy finance_audit_log_select_own on public.finance_audit_log;
create policy finance_audit_log_select_own on public.finance_audit_log for select to authenticated
    using (nexa_finance_private.audit_access(admin_id,entity_type,entity_id));

create table public.finance_personal_accounts (
    id uuid primary key default gen_random_uuid(),
    book_id uuid not null references public.finance_books(id) on delete cascade,
    name text not null check (length(trim(name)) between 1 and 80),
    account_type text not null check (account_type in ('bank','wallet','cash','savings','credit_card')),
    opening_balance numeric(18,2) not null default 0,
    credit_limit numeric(18,2) not null default 0 check (credit_limit>=0),
    institution text not null default '',
    created_at timestamptz not null default now(),
    unique(book_id,id),
    check (account_type<>'credit_card' or opening_balance=0)
);
create table public.finance_personal_debts (
    id uuid primary key default gen_random_uuid(),
    book_id uuid not null references public.finance_books(id) on delete cascade,
    name text not null check (length(trim(name)) between 1 and 100),
    creditor text not null default '',
    debt_type text not null default 'loan' check (debt_type in ('loan','credit_card','informal','purchase')),
    opening_balance numeric(18,2) not null check (opening_balance>=0),
    opening_interest numeric(18,2) not null default 0 check (opening_interest>=0),
    opening_fees numeric(18,2) not null default 0 check (opening_fees>=0),
    annual_rate numeric(9,4) check (annual_rate>=0 and annual_rate<=1000),
    due_date date, cutoff_day integer check (cutoff_day between 1 and 31),
    minimum_payment numeric(18,2) not null default 0 check (minimum_payment>=0),
    notes text not null default '', created_at timestamptz not null default now(),
    unique(book_id,id),
    check (opening_balance+opening_interest+opening_fees>0)
);
create table public.finance_personal_transactions (
    id uuid primary key default gen_random_uuid(),
    book_id uuid not null references public.finance_books(id) on delete cascade,
    account_id uuid not null, to_account_id uuid,
    kind text not null check (kind in ('income','expense','transfer','adjustment','debt_payment')),
    amount numeric(18,2) not null check (amount>0),
    adjustment_direction integer not null default 1 check (adjustment_direction in (-1,1)),
    status text not null default 'confirmed' check (status in ('confirmed','planned','reversed')),
    operation_date date not null default (now() at time zone 'America/Bogota')::date,
    concept text not null check (length(trim(concept)) between 1 and 180),
    category text not null default 'General', notes text not null default '',
    receipt_path text,
    created_at timestamptz not null default now(),
    unique(book_id,id),
    foreign key(book_id,account_id) references public.finance_personal_accounts(book_id,id),
    foreign key(book_id,to_account_id) references public.finance_personal_accounts(book_id,id),
    check ((kind='transfer' and to_account_id is not null and account_id<>to_account_id) or (kind<>'transfer' and to_account_id is null))
);
create index finance_personal_transactions_book_date on public.finance_personal_transactions(book_id,operation_date desc,created_at desc);
create index finance_personal_transactions_account on public.finance_personal_transactions(book_id,account_id,status);
create index finance_personal_transactions_target on public.finance_personal_transactions(book_id,to_account_id,status);
create table public.finance_personal_debt_payments (
    id uuid primary key default gen_random_uuid(),
    book_id uuid not null references public.finance_books(id) on delete cascade,
    debt_id uuid not null, transaction_id uuid not null unique,
    principal_amount numeric(18,2) not null check (principal_amount>=0),
    interest_amount numeric(18,2) not null default 0 check (interest_amount>=0),
    fees_amount numeric(18,2) not null default 0 check (fees_amount>=0),
    created_at timestamptz not null default now(),
    foreign key(book_id,debt_id) references public.finance_personal_debts(book_id,id),
    foreign key(book_id,transaction_id) references public.finance_personal_transactions(book_id,id),
    check (principal_amount+interest_amount+fees_amount>0)
);
create table public.finance_personal_debt_adjustments (
    id uuid primary key default gen_random_uuid(),
    book_id uuid not null references public.finance_books(id) on delete cascade,
    debt_id uuid not null, amount numeric(18,2) not null check (amount<>0),
    component text not null default 'principal' check (component in ('principal','interest','fees')),
    reference_transaction_id uuid references public.finance_personal_transactions(id),
    reason text not null check (length(trim(reason)) between 1 and 240),
    operation_date date not null default (now() at time zone 'America/Bogota')::date,
    created_at timestamptz not null default now(),
    foreign key(book_id,debt_id) references public.finance_personal_debts(book_id,id)
);
create index finance_personal_debt_payments_debt on public.finance_personal_debt_payments(debt_id);
create index finance_personal_debt_payments_book on public.finance_personal_debt_payments(book_id,debt_id);
create index finance_personal_debt_adjustments_debt on public.finance_personal_debt_adjustments(debt_id);
create index finance_personal_debt_adjustments_book on public.finance_personal_debt_adjustments(book_id,debt_id);
create table public.finance_personal_reminders (
    id uuid primary key default gen_random_uuid(),
    book_id uuid not null references public.finance_books(id) on delete cascade,
    title text not null check (length(trim(title)) between 1 and 120),
    due_date date not null, repeat_monthly boolean not null default false,
    completed boolean not null default false, created_at timestamptz not null default now()
);
create table public.finance_personal_goals (
    id uuid primary key default gen_random_uuid(),
    book_id uuid not null references public.finance_books(id) on delete cascade,
    name text not null check (length(trim(name)) between 1 and 100),
    target_amount numeric(18,2) not null check (target_amount>0),
    saved_amount numeric(18,2) not null default 0 check (saved_amount>=0),
    target_date date, created_at timestamptz not null default now()
);
create index finance_personal_reminders_book on public.finance_personal_reminders(book_id,due_date);
create index finance_personal_goals_book on public.finance_personal_goals(book_id);
create table public.finance_personal_budgets (
    id uuid primary key default gen_random_uuid(),
    book_id uuid not null references public.finance_books(id) on delete cascade,
    month_key text not null check (month_key ~ '^\d{4}-(0[1-9]|1[0-2])$'),
    category text not null check (length(trim(category)) between 1 and 60),
    amount numeric(18,2) not null check (amount>=0),
    unique(book_id,month_key,category)
);
create table public.finance_personal_audit (
    id uuid primary key default gen_random_uuid(),
    book_id uuid not null references public.finance_books(id) on delete cascade,
    actor_id uuid not null references public.profiles(id),
    action text not null, entity_id uuid, details jsonb not null default '{}',
    request_id uuid not null, created_at timestamptz not null default now(),
    unique(book_id,request_id)
);
create index finance_personal_audit_book_date on public.finance_personal_audit(book_id,created_at desc);

-- Only RPCs can mutate personal balances. Direct client writes are disallowed.
do $$ declare t text; begin
    foreach t in array array['finance_personal_accounts','finance_personal_debts','finance_personal_transactions','finance_personal_debt_payments','finance_personal_debt_adjustments','finance_personal_reminders','finance_personal_goals','finance_personal_budgets','finance_personal_audit'] loop
        execute format('alter table public.%I enable row level security',t);
        execute format('revoke all on public.%I from anon, authenticated',t);
        execute format('grant select on public.%I to authenticated',t);
        execute format('create policy %I on public.%I for select to authenticated using (public.can_access_finance_book(book_id))',t||'_read',t);
    end loop;
end $$;

create function nexa_finance_private.debt_totals(p_debt_id uuid)
returns jsonb language sql stable security invoker set search_path = '' as $$
    with payments as (
        select coalesce(sum(p.principal_amount),0) as principal,coalesce(sum(p.interest_amount),0) as interest,coalesce(sum(p.fees_amount),0) as fees
        from public.finance_personal_debt_payments p join public.finance_personal_transactions t on t.id=p.transaction_id
        where p.debt_id=p_debt_id and t.status='confirmed'
    ), adjustments as (
        select coalesce(sum(a.amount) filter(where a.component='principal'),0) as principal,
            coalesce(sum(a.amount) filter(where a.component='interest'),0) as interest,
            coalesce(sum(a.amount) filter(where a.component='fees'),0) as fees
        from public.finance_personal_debt_adjustments a left join public.finance_personal_transactions t on t.id=a.reference_transaction_id
        where a.debt_id=p_debt_id and (a.reference_transaction_id is null or t.status='confirmed')
    ), balances as (
        select d.opening_balance+a.principal-p.principal as principal,
            greatest(0,d.opening_interest+a.interest-p.interest) as interest,
            greatest(0,d.opening_fees+a.fees-p.fees) as fees,p.principal as paid
        from public.finance_personal_debts d cross join payments p cross join adjustments a where d.id=p_debt_id
    ) select jsonb_build_object('remaining_principal',principal,'remaining_interest',interest,'remaining_fees',fees,
        'remaining_balance',principal+interest+fees,'principal_paid',paid) from balances;
$$;
revoke all on function nexa_finance_private.debt_totals(uuid) from public,anon;
grant execute on function nexa_finance_private.debt_totals(uuid) to authenticated;

create function public.finance_personal_snapshot(p_book_id uuid)
returns jsonb language plpgsql stable security invoker set search_path = '' as $$
declare b public.finance_books; accounts jsonb; debts jsonb;
begin
    select * into b from public.finance_books where id=p_book_id;
    if not found or b.book_type<>'personal' then raise exception 'Contabilidad personal no encontrada.' using errcode='42501'; end if;
    select coalesce(jsonb_agg(to_jsonb(a) || jsonb_build_object('balance',case when a.account_type='credit_card' then 0 else a.opening_balance + coalesce((
        select sum(case when t.kind='income' then t.amount when t.kind in ('expense','debt_payment') then -t.amount
            when t.kind='adjustment' then t.amount*t.adjustment_direction
            when t.kind='transfer' and t.to_account_id=a.id then t.amount else -t.amount end)
        from public.finance_personal_transactions t where t.book_id=p_book_id and t.status='confirmed' and (t.account_id=a.id or t.to_account_id=a.id)
    ),0) end) order by a.created_at),'[]'::jsonb) into accounts from public.finance_personal_accounts a where a.book_id=p_book_id;
    select coalesce(jsonb_agg(to_jsonb(d) || nexa_finance_private.debt_totals(d.id)
        order by d.created_at),'[]'::jsonb) into debts from public.finance_personal_debts d where d.book_id=p_book_id;
    return jsonb_build_object('book',to_jsonb(b),'accounts',accounts,'debts',debts,
        'total_money',coalesce((select sum((a->>'balance')::numeric) from jsonb_array_elements(accounts) a),0),
        'total_debt',coalesce((select sum((d->>'remaining_balance')::numeric) from jsonb_array_elements(debts) d),0),
        'planned',coalesce((select jsonb_agg(t order by t.operation_date) from public.finance_personal_transactions t where t.book_id=p_book_id and t.status='planned'),'[]'::jsonb),
        'reminders',coalesce((select jsonb_agg(r order by r.due_date) from public.finance_personal_reminders r where r.book_id=p_book_id),'[]'::jsonb),
        'goals',coalesce((select jsonb_agg(g order by g.created_at) from public.finance_personal_goals g where g.book_id=p_book_id),'[]'::jsonb),
        'budgets',coalesce((select jsonb_agg(g) from public.finance_personal_budgets g where g.book_id=p_book_id),'[]'::jsonb),
        'monthly',coalesce((select jsonb_agg(x) from (
            select to_char(t.operation_date,'YYYY-MM') as month_key,t.category,
                sum(case when t.kind='income' then t.amount else 0 end) as income,
                sum(case when t.kind in ('expense','debt_payment') then t.amount else 0 end) as expense
            from public.finance_personal_transactions t where t.book_id=p_book_id and t.status='confirmed'
            group by to_char(t.operation_date,'YYYY-MM'),t.category
        ) x),'[]'::jsonb));
end;
$$;
revoke all on function public.finance_personal_snapshot(uuid) from public,anon;
grant execute on function public.finance_personal_snapshot(uuid) to authenticated;

create function nexa_finance_private.personal_mutate(p_book_id uuid,p_action text,p_data jsonb,p_request_id uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
    b public.finance_books; previous public.finance_personal_audit;
    item_id uuid; account_id uuid; target_id uuid; debt_id uuid; amount numeric(18,2);
    principal numeric(18,2); interest numeric(18,2); fees numeric(18,2); remaining numeric(18,2);
    action_date date; item_status text; item_kind text; before_row jsonb; result jsonb;
    operation_id uuid; receipt text; uid uuid:=auth.uid(); numeric_key text; numeric_value numeric; totals jsonb; component text;
begin
    if uid is null or not public.is_admin() then raise exception 'Sesión no autorizada.' using errcode='42501'; end if;
    select * into b from public.finance_books where id=p_book_id for update;
    if not found or b.book_type<>'personal' or b.admin_id<>uid then
        raise exception 'Solo el creador puede modificar esta contabilidad.' using errcode='42501';
    end if;
    if p_request_id is null then raise exception 'Falta identificador de operación.'; end if;
    foreach numeric_key in array array['opening_balance','opening_interest','opening_fees','credit_limit','annual_rate','minimum_payment','amount','principal_amount','interest_amount','fees_amount','target_amount','saved_amount'] loop
        if nullif(trim(p_data->>numeric_key),'') is not null then
            numeric_value:=(p_data->>numeric_key)::numeric;
            if numeric_value::text in ('NaN','Infinity','-Infinity') then raise exception 'Los valores deben ser números finitos.'; end if;
        end if;
    end loop;
    select * into previous from public.finance_personal_audit where book_id=p_book_id and request_id=p_request_id;
    if found then
        if previous.action<>p_action or previous.details->'input' is distinct from p_data then raise exception 'Identificador de operación ya utilizado.'; end if;
        return previous.details->'result';
    end if;
    action_date:=coalesce(nullif(p_data->>'operation_date','')::date,(now() at time zone 'America/Bogota')::date);
    item_id:=nullif(p_data->>'id','')::uuid;
    receipt:=nullif(p_data->>'receipt_path','');
    if receipt is not null and split_part(receipt,'/',1)<>p_book_id::text then raise exception 'Comprobante de otra contabilidad.'; end if;

    if p_action='account' then
        insert into public.finance_personal_accounts(book_id,name,account_type,opening_balance,credit_limit,institution)
        values(p_book_id,trim(p_data->>'name'),p_data->>'account_type',coalesce((p_data->>'opening_balance')::numeric,0),coalesce((p_data->>'credit_limit')::numeric,0),coalesce(p_data->>'institution','')) returning id into item_id;
    elsif p_action='account_details' then
        select to_jsonb(a) into before_row from public.finance_personal_accounts a where a.id=item_id and a.book_id=p_book_id;
        if not found then raise exception 'Cuenta no encontrada.'; end if;
        update public.finance_personal_accounts set name=trim(p_data->>'name'),institution=coalesce(p_data->>'institution',''),
            credit_limit=case when account_type='credit_card' then coalesce((p_data->>'credit_limit')::numeric,0) else 0 end
            where id=item_id and book_id=p_book_id;
    elsif p_action='debt' then
        insert into public.finance_personal_debts(book_id,name,creditor,debt_type,opening_balance,opening_interest,opening_fees,annual_rate,due_date,cutoff_day,minimum_payment,notes)
        values(p_book_id,trim(p_data->>'name'),coalesce(p_data->>'creditor',''),coalesce(p_data->>'debt_type','loan'),(p_data->>'opening_balance')::numeric,coalesce((p_data->>'opening_interest')::numeric,0),coalesce((p_data->>'opening_fees')::numeric,0),nullif(p_data->>'annual_rate','')::numeric,nullif(p_data->>'due_date','')::date,nullif(p_data->>'cutoff_day','')::integer,coalesce(nullif(p_data->>'minimum_payment','')::numeric,0),coalesce(p_data->>'notes','')) returning id into item_id;
    elsif p_action in ('transaction','payment') then
        account_id:=(p_data->>'account_id')::uuid;
        if not exists(select 1 from public.finance_personal_accounts a where a.id=account_id and a.book_id=p_book_id and a.account_type<>'credit_card') then raise exception 'Selecciona una cuenta de dinero de esta contabilidad.'; end if;
        target_id:=nullif(p_data->>'to_account_id','')::uuid;
        item_kind:=case when p_action='payment' then 'debt_payment' else p_data->>'kind' end;
        item_status:=coalesce(p_data->>'status','confirmed');
        if item_status not in ('confirmed','planned') then raise exception 'Estado no válido.'; end if;
        if p_action='transaction' and item_kind not in ('income','expense','transfer','adjustment') then raise exception 'Tipo de movimiento no válido.'; end if;
        if item_status='confirmed' and action_date>(now() at time zone 'America/Bogota')::date then raise exception 'Un pago futuro debe quedar programado hasta que confirmes que ocurrió.'; end if;
        if item_kind='transfer' and not exists(select 1 from public.finance_personal_accounts a where a.id=target_id and a.book_id=p_book_id and a.id<>account_id and a.account_type<>'credit_card') then raise exception 'Selecciona otra cuenta de destino de esta contabilidad.'; end if;
        if item_kind<>'transfer' then target_id:=null; end if;
        if p_action='payment' then
            debt_id:=(p_data->>'debt_id')::uuid;
            select nexa_finance_private.debt_totals(d.id) into totals from public.finance_personal_debts d where d.id=debt_id and d.book_id=p_book_id for update;
            if not found then raise exception 'Deuda no encontrada en esta contabilidad.'; end if;
            remaining:=(totals->>'remaining_principal')::numeric;
            principal:=coalesce((p_data->>'principal_amount')::numeric,0);interest:=coalesce((p_data->>'interest_amount')::numeric,0);fees:=coalesce((p_data->>'fees_amount')::numeric,0);
            if principal<0 or interest<0 or fees<0 or principal+interest+fees<=0 then raise exception 'El abono debe ser mayor que cero y sus componentes no pueden ser negativos.'; end if;
            if principal>remaining then raise exception 'El abono a capital supera el saldo pendiente.'; end if;
            amount:=principal+interest+fees;
        else amount:=(p_data->>'amount')::numeric; end if;
        insert into public.finance_personal_transactions(book_id,account_id,to_account_id,kind,amount,adjustment_direction,status,operation_date,concept,category,notes,receipt_path)
        values(p_book_id,account_id,target_id,item_kind,amount,coalesce((p_data->>'adjustment_direction')::integer,1),item_status,action_date,trim(p_data->>'concept'),coalesce(nullif(trim(p_data->>'category'),''),'General'),coalesce(p_data->>'notes',''),receipt) returning id into item_id;
        if p_action='payment' then
            insert into public.finance_personal_debt_payments(book_id,debt_id,transaction_id,principal_amount,interest_amount,fees_amount)
            values(p_book_id,debt_id,item_id,principal,interest,fees);
            if item_status='confirmed' then
                if interest>(totals->>'remaining_interest')::numeric then
                    insert into public.finance_personal_debt_adjustments(book_id,debt_id,amount,component,reference_transaction_id,reason,operation_date)
                    values(p_book_id,debt_id,interest-(totals->>'remaining_interest')::numeric,'interest',item_id,'Intereses registrados con el pago',action_date);
                end if;
                if fees>(totals->>'remaining_fees')::numeric then
                    insert into public.finance_personal_debt_adjustments(book_id,debt_id,amount,component,reference_transaction_id,reason,operation_date)
                    values(p_book_id,debt_id,fees-(totals->>'remaining_fees')::numeric,'fees',item_id,'Cargos registrados con el pago',action_date);
                end if;
            end if;
        end if;
    elsif p_action in ('confirm','reverse') then
        select to_jsonb(t) into before_row from public.finance_personal_transactions t where t.id=item_id and t.book_id=p_book_id for update;
        if not found then raise exception 'Movimiento no encontrado.'; end if;
        if p_action='confirm' and before_row->>'status'<>'planned' then raise exception 'Solo se confirman movimientos programados.'; end if;
        if p_action='reverse' and before_row->>'status'='reversed' then raise exception 'El movimiento ya fue anulado.'; end if;
        if p_action='confirm' then
            if action_date>(now() at time zone 'America/Bogota')::date then raise exception 'Selecciona la fecha real del pago.'; end if;
            select p.debt_id,p.principal_amount,p.interest_amount,p.fees_amount into debt_id,principal,interest,fees from public.finance_personal_debt_payments p where p.transaction_id=item_id;
            if found then
                totals:=nexa_finance_private.debt_totals(debt_id);
                remaining:=(totals->>'remaining_principal')::numeric;
                if principal>remaining then raise exception 'El abono a capital supera el saldo pendiente actual.'; end if;
                if interest>(totals->>'remaining_interest')::numeric then
                    insert into public.finance_personal_debt_adjustments(book_id,debt_id,amount,component,reference_transaction_id,reason,operation_date)
                    values(p_book_id,debt_id,interest-(totals->>'remaining_interest')::numeric,'interest',item_id,'Intereses registrados con el pago',action_date);
                end if;
                if fees>(totals->>'remaining_fees')::numeric then
                    insert into public.finance_personal_debt_adjustments(book_id,debt_id,amount,component,reference_transaction_id,reason,operation_date)
                    values(p_book_id,debt_id,fees-(totals->>'remaining_fees')::numeric,'fees',item_id,'Cargos registrados con el pago',action_date);
                end if;
            end if;
        end if;
        if p_action='reverse' and length(trim(coalesce(p_data->>'reason','')))=0 then raise exception 'Indica el motivo de la anulación.'; end if;
        update public.finance_personal_transactions set status=case when p_action='confirm' then 'confirmed' else 'reversed' end,
            operation_date=case when p_action='confirm' then action_date else operation_date end where id=item_id and book_id=p_book_id;
    elsif p_action='debt_adjustment' then
        if action_date>(now() at time zone 'America/Bogota')::date then raise exception 'Registra el ajuste en la fecha real del cargo.'; end if;
        debt_id:=(p_data->>'debt_id')::uuid;amount:=(p_data->>'amount')::numeric;
        component:=coalesce(p_data->>'component','principal');
        if component not in ('principal','interest','fees') then raise exception 'Componente no válido.'; end if;
        select nexa_finance_private.debt_totals(d.id) into totals from public.finance_personal_debts d where d.id=debt_id and d.book_id=p_book_id;
        remaining:=(totals->>('remaining_'||component))::numeric;
        if not found or remaining+amount<0 then raise exception 'El ajuste no puede dejar la deuda por debajo de cero.'; end if;
        insert into public.finance_personal_debt_adjustments(book_id,debt_id,amount,component,reason,operation_date)
        values(p_book_id,debt_id,amount,component,trim(p_data->>'reason'),action_date) returning id into item_id;
    elsif p_action='debt_details' then
        select to_jsonb(d) into before_row from public.finance_personal_debts d where d.id=item_id and d.book_id=p_book_id;
        if not found then raise exception 'Deuda no encontrada.'; end if;
        update public.finance_personal_debts set due_date=nullif(p_data->>'due_date','')::date,
            minimum_payment=coalesce(nullif(p_data->>'minimum_payment','')::numeric,0),notes=coalesce(p_data->>'notes',''),
            annual_rate=nullif(p_data->>'annual_rate','')::numeric,cutoff_day=nullif(p_data->>'cutoff_day','')::integer
            where id=item_id and book_id=p_book_id;
    elsif p_action='reminder' then
        insert into public.finance_personal_reminders(book_id,title,due_date,repeat_monthly)
        values(p_book_id,trim(p_data->>'title'),(p_data->>'due_date')::date,coalesce((p_data->>'repeat_monthly')::boolean,false)) returning id into item_id;
    elsif p_action='reminder_done' then
        update public.finance_personal_reminders set
            completed=not repeat_monthly,
            due_date=case when repeat_monthly then (due_date+interval '1 month')::date else due_date end
            where id=item_id and book_id=p_book_id;
        if not found then raise exception 'Recordatorio no encontrado.'; end if;
    elsif p_action='goal' then
        insert into public.finance_personal_goals(book_id,name,target_amount,saved_amount,target_date)
        values(p_book_id,trim(p_data->>'name'),(p_data->>'target_amount')::numeric,coalesce((p_data->>'saved_amount')::numeric,0),nullif(p_data->>'target_date','')::date) returning id into item_id;
    elsif p_action='goal_progress' then
        update public.finance_personal_goals set saved_amount=(p_data->>'saved_amount')::numeric where id=item_id and book_id=p_book_id;
        if not found then raise exception 'Meta no encontrada.'; end if;
    elsif p_action='budget' then
        insert into public.finance_personal_budgets(book_id,month_key,category,amount)
        values(p_book_id,p_data->>'month_key',trim(p_data->>'category'),(p_data->>'amount')::numeric)
        on conflict(book_id,month_key,category) do update set amount=excluded.amount returning id into item_id;
    else raise exception 'Operación no reconocida.'; end if;
    result:=jsonb_build_object('id',item_id,'action',p_action);
    insert into public.finance_personal_audit(book_id,actor_id,action,entity_id,details,request_id)
    values(p_book_id,uid,p_action,item_id,jsonb_build_object('input',p_data,'before',before_row,'result',result),p_request_id);
    update public.finance_books set updated_at=now() where id=p_book_id;
    return result;
end;
$$;
revoke all on function nexa_finance_private.personal_mutate(uuid,text,jsonb,uuid) from public,anon;
grant execute on function nexa_finance_private.personal_mutate(uuid,text,jsonb,uuid) to authenticated;
create function public.finance_personal_mutate(p_book_id uuid,p_action text,p_data jsonb,p_request_id uuid)
returns jsonb language sql security invoker set search_path = '' as $$
    select nexa_finance_private.personal_mutate(p_book_id,p_action,p_data,p_request_id);
$$;
revoke all on function public.finance_personal_mutate(uuid,text,jsonb,uuid) from public,anon;
grant execute on function public.finance_personal_mutate(uuid,text,jsonb,uuid) to authenticated;

create function public.finance_personal_export(p_book_id uuid)
returns jsonb language plpgsql stable security invoker set search_path = '' as $$
begin
    if not exists(select 1 from public.finance_books where id=p_book_id and book_type='personal') then
        raise exception 'Contabilidad no encontrada.' using errcode='42501';
    end if;
    return coalesce((select jsonb_agg(to_jsonb(t) || jsonb_build_object('principal_amount',p.principal_amount,'interest_amount',p.interest_amount,'fees_amount',p.fees_amount)
        order by t.operation_date desc,t.created_at desc,t.id)
        from public.finance_personal_transactions t left join public.finance_personal_debt_payments p on p.transaction_id=t.id
        where t.book_id=p_book_id),'[]'::jsonb);
end;
$$;
revoke all on function public.finance_personal_export(uuid) from public,anon;
grant execute on function public.finance_personal_export(uuid) to authenticated;

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('finance-personal-receipts','finance-personal-receipts',false,10485760,array['image/jpeg','image/png','image/webp','application/pdf'])
on conflict(id) do nothing;
create policy finance_personal_files_read on storage.objects for select to authenticated
    using (bucket_id='finance-personal-receipts' and exists (
        select 1 from public.finance_books b where b.id::text=split_part(name,'/',1) and b.book_type='personal' and public.can_access_finance_book(b.id)));
create policy finance_personal_files_insert on storage.objects for insert to authenticated
    with check (bucket_id='finance-personal-receipts' and exists (
        select 1 from public.finance_books b where b.id::text=split_part(name,'/',1) and b.book_type='personal' and b.admin_id=auth.uid()));
create policy finance_personal_files_delete on storage.objects for delete to authenticated
    using (bucket_id='finance-personal-receipts' and exists (
        select 1 from public.finance_books b where b.id::text=split_part(name,'/',1) and b.book_type='personal' and b.admin_id=auth.uid()));

notify pgrst,'reload schema';
