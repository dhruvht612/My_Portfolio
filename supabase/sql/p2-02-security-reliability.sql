-- P2 step 2: two-factor enforcement, error tracking, feature flags.
-- Run in Supabase Dashboard -> SQL Editor AFTER p0-02. One transaction; safe to re-run.
--
-- Lost your authenticator? Remove the factor here, then sign in with your password:
--   delete from auth.mfa_factors where user_id in (select user_id from public.admin_users);

begin;

-- 1. is_admin(): once you turn on two-factor login, a password-only session is not admin.
--    Every admin policy already calls this function, so no policy changes are needed.
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.admin_users where user_id = (select auth.uid()))
    and (
      coalesce((select auth.jwt()) ->> 'aal', 'aal1') = 'aal2'
      or not exists (
        select 1 from auth.mfa_factors
        where user_id = (select auth.uid()) and status = 'verified'
      )
    );
$$;
revoke all on function public.is_admin() from public;
grant execute on function public.is_admin() to anon, authenticated;

-- 2. client_errors: browsers can add a report; only admins can read or delete them.
create table if not exists public.client_errors (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  message text not null check (char_length(message) <= 500),
  source text check (char_length(source) <= 40),
  stack text check (char_length(stack) <= 4000),
  path text check (char_length(path) <= 200),
  user_agent text check (char_length(user_agent) <= 300)
);
create index if not exists client_errors_created_at_idx on public.client_errors (created_at desc);
alter table public.client_errors enable row level security;
revoke all on public.client_errors from anon, authenticated;
grant insert on public.client_errors to anon, authenticated;
grant select, delete on public.client_errors to authenticated;
drop policy if exists "anyone can report" on public.client_errors;
create policy "anyone can report" on public.client_errors
  for insert to anon, authenticated with check (true);
drop policy if exists "admin read" on public.client_errors;
create policy "admin read" on public.client_errors
  for select to authenticated using ((select public.is_admin()));
drop policy if exists "admin delete" on public.client_errors;
create policy "admin delete" on public.client_errors
  for delete to authenticated using ((select public.is_admin()));

-- 3. feature_flags: everyone reads, admins switch. A missing flag counts as on.
create table if not exists public.feature_flags (
  id text primary key,
  enabled boolean not null default true,
  description text
);
alter table public.feature_flags enable row level security;
revoke all on public.feature_flags from anon, authenticated;
grant select on public.feature_flags to anon, authenticated;
grant update on public.feature_flags to authenticated;
drop policy if exists "public read" on public.feature_flags;
create policy "public read" on public.feature_flags
  for select to anon, authenticated using (true);
drop policy if exists "admin update" on public.feature_flags;
create policy "admin update" on public.feature_flags
  for update to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));
insert into public.feature_flags (id, description)
values ('contact_form', 'Contact form accepts messages')
on conflict (id) do nothing;

-- Fails (and rolls everything back) if is_admin() cannot read the tables it needs.
select public.is_admin() as should_be_false_here;

commit;
