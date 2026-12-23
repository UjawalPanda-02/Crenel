-- Run once when upgrading a v0.3/v0.4 Supabase test project.
begin;
create table public.vs_reviews (
  matter uuid primary key references public.vs_cases(id),
  payload jsonb not null
);
alter table public.vs_reviews enable row level security;
revoke all on public.vs_reviews from public, anon, authenticated;
grant select, insert, update on public.vs_reviews to service_role;
commit;
