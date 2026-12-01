const fs=require('node:fs');
const path=require('node:path');
const assert=require('node:assert/strict');
const {randomUUID}=require('node:crypto');
const {PGlite}=require('@electric-sql/pglite');
const root=path.resolve(__dirname,'../..');
const migration=fs.readFileSync(path.join(root,'supabase/migrations',fs.readdirSync(path.join(root,'supabase/migrations')).find(name=>name.endsWith('_personal_finance_and_book_visibility.sql'))),'utf8');
const users={a:'10000000-0000-4000-8000-000000000001',b:'10000000-0000-4000-8000-000000000002',ceo:'10000000-0000-4000-8000-000000000003',client:'10000000-0000-4000-8000-000000000004',inactive:'10000000-0000-4000-8000-000000000005'};

exports.createFixture=async function(){const db=new PGlite();
 await db.exec(`
 create role anon;create role authenticated;
 create schema auth;grant usage on schema auth,public to authenticated,anon;
 create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
 create table public.profiles(id uuid primary key,role text not null,full_name text default 'Test',email text default '',is_active boolean default true);
 create table public.workspaces(id uuid primary key);create table public.projects(id uuid primary key,name text);
 create function public.is_admin() returns boolean language sql stable security definer as $$select exists(select 1 from public.profiles where id=auth.uid() and role in ('admin','owner') and is_active)$$;
 create function public.is_owner() returns boolean language sql stable security definer as $$select exists(select 1 from public.profiles where id=auth.uid() and role='owner' and is_active)$$;
 create function public.set_updated_at() returns trigger language plpgsql as $$begin new.updated_at=now();return new;end;$$;
 create schema storage;create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);
 create table storage.objects(id uuid default gen_random_uuid(),bucket_id text,name text);alter table storage.objects enable row level security;
 create function storage.foldername(text) returns text[] language sql as $$select string_to_array($1,'/')$$;
 `);
 for(const file of ['20260729150000_create_finance_erp.sql','20260729160000_finance_erp_phase2.sql','20260729200000_finance_books_v2.sql'])await db.exec(fs.readFileSync(path.join(root,'supabase/migrations',file),'utf8'));
 const legacy=fs.readFileSync(path.join(root,'supabase/migrations/20260807010000_simplify_admin_permissions.sql'),'utf8');
 await db.exec(legacy.slice(legacy.indexOf('-- 8) Contabilidad compartida')));
 await db.exec(`grant select,insert,update,delete on all tables in schema public to authenticated;grant usage on schema storage to authenticated;`);
 for(const [name,id] of Object.entries(users))await db.query('insert into profiles(id,role,is_active) values ($1,$2,$3)',[id,name==='ceo'?'owner':name==='client'?'client':'admin',name!=='inactive']);
 const old=(await db.query("insert into finance_books(admin_id,name) values ($1,'Legacy') returning id",[users.a])).rows[0].id;
 await db.exec(migration);

return {db,users,old};};
