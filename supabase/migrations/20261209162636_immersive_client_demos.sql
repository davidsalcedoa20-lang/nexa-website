-- Presentaciones independientes del contenido público y de los módulos actuales del Hub.
create table public.immersive_demos (
  id uuid primary key default gen_random_uuid(),
  created_by uuid not null references auth.users(id) on delete cascade default auth.uid(),
  template text not null default 'automotive' check (template = 'automotive'),
  name text not null check (length(btrim(name)) between 1 and 100),
  slug text not null unique check (slug ~ '^[a-z0-9][a-z0-9-]{2,69}$'),
  config jsonb not null default '{}'::jsonb check (jsonb_typeof(config) = 'object' and octet_length(config::text) <= 750000),
  is_published boolean not null default false,
  version integer not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index immersive_demos_creator_updated on public.immersive_demos(created_by,updated_at desc);
alter table public.immersive_demos enable row level security;
revoke all on public.immersive_demos from public,anon,authenticated;
grant select on public.immersive_demos to anon,authenticated;
grant insert,delete on public.immersive_demos to authenticated;
grant update (name,slug,config,is_published) on public.immersive_demos to authenticated;

create policy immersive_demos_public_read on public.immersive_demos for select to anon,authenticated using (is_published);
create policy immersive_demos_creator_read on public.immersive_demos for select to authenticated
  using (created_by=(select auth.uid()) and (select public.is_admin()));
create policy immersive_demos_creator_insert on public.immersive_demos for insert to authenticated
  with check (created_by=(select auth.uid()) and (select public.is_admin()));
create policy immersive_demos_creator_update on public.immersive_demos for update to authenticated
  using (created_by=(select auth.uid()) and (select public.is_admin()))
  with check (created_by=(select auth.uid()) and (select public.is_admin()));
create policy immersive_demos_creator_delete on public.immersive_demos for delete to authenticated
  using (created_by=(select auth.uid()) and (select public.is_admin()));

create function public.touch_immersive_demo() returns trigger
language plpgsql security invoker set search_path=public as $$
begin
  new.updated_at=clock_timestamp();
  new.version=old.version+1;
  return new;
end;
$$;
revoke all on function public.touch_immersive_demo() from public,anon,authenticated;
create trigger immersive_demos_updated before update on public.immersive_demos
  for each row execute function public.touch_immersive_demo();
comment on table public.immersive_demos is 'Demos inmersivas personalizables. Solo el creador activo del Hub puede editar; únicamente las publicadas admiten lectura pública.';
