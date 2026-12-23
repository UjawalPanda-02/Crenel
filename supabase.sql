-- Apply once to a dedicated prototype project. No public client access.
begin;
create table public.vs_cases (
  id uuid primary key, title text not null, reference text unique not null,
  court text not null, hearing text not null, status text not null
);
create table public.vs_files (
  id uuid primary key, matter uuid not null references public.vs_cases(id),
  name text not null, shared smallint not null check (shared in (0,1)), data text not null
);
create index vs_files_matter on public.vs_files(matter);
alter table public.vs_cases enable row level security;
alter table public.vs_files enable row level security;
revoke all on public.vs_cases, public.vs_files from public, anon, authenticated;
grant select, insert, update on public.vs_cases, public.vs_files to service_role;
commit;
