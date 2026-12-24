begin;
create table public.v1_profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null check (length(trim(display_name)) between 2 and 100),
  kind text not null check (kind in ('client','advocate','firm','admin')),
  status text not null default 'pending' check (status in ('pending','active','suspended')),
  created_at timestamptz not null default now()
);

create function public.v1_initial_status() returns trigger language plpgsql
set search_path = '' as $$
begin
  new.status := case when new.kind = 'client' then 'active' else 'pending' end;
  return new;
end $$;
revoke execute on function public.v1_initial_status() from public;
create trigger v1_status before insert on public.v1_profiles
for each row execute function public.v1_initial_status();

alter table public.v1_profiles enable row level security;
revoke all on public.v1_profiles from public, anon, authenticated;
grant select, insert(user_id,display_name,kind) on public.v1_profiles to authenticated;
create policy read_self on public.v1_profiles for select to authenticated
using (user_id = (select auth.uid()));
create policy create_self on public.v1_profiles for insert to authenticated
with check (user_id = (select auth.uid()) and kind in ('client','advocate','firm')
  and status = case when kind = 'client' then 'active' else 'pending' end);
commit;
