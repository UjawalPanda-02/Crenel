-- Disposable CI PostgreSQL only. Do not run this fixture on Supabase.
create role authenticated;
create role anon;
create schema auth;
create table auth.users(id uuid primary key);
create function auth.uid() returns uuid language sql stable as $$
 select current_setting('test.uid')::uuid
$$;
grant usage on schema auth to authenticated;
\ir migrations/001_foundation.sql
insert into auth.users values ('00000000-0000-4000-8000-000000000001'), ('00000000-0000-4000-8000-000000000002');
set role authenticated;
set test.uid = '00000000-0000-4000-8000-000000000001';
insert into v1_profiles(user_id,display_name,kind) values (auth.uid(),'Lawyer','advocate');
do $$ begin
 if (select count(*) from v1_profiles where status='pending') <> 1 then raise exception 'pending verification failed'; end if;
 begin
  update v1_profiles set status='active';
  raise exception 'self approval allowed';
 exception when insufficient_privilege then null; end;
end $$;
set test.uid = '00000000-0000-4000-8000-000000000002';
do $$ begin
 if exists(select from v1_profiles) then raise exception 'cross-account read'; end if;
 begin
  insert into v1_profiles(user_id,display_name,kind) values(auth.uid(),'User','admin');
  raise exception 'public admin signup allowed';
 exception when insufficient_privilege then null; end;
end $$;
insert into v1_profiles(user_id,display_name,kind) values(auth.uid(),'User','client');
do $$ begin
 if (select count(*) from v1_profiles where status='active') <> 1 then raise exception 'client onboarding failed'; end if;
end $$;
