-- Apply this upgrade once to a project that already has vs_cases.
begin;
create table public.vs_notebooks (
  matter uuid not null references public.vs_cases(id),
  version integer not null check(version > 0),
  saved text not null,
  payload jsonb not null,
  primary key(matter, version)
);
alter table public.vs_notebooks enable row level security;
revoke all on public.vs_notebooks from public, anon, authenticated;
grant select, insert on public.vs_notebooks to service_role;
commit;
