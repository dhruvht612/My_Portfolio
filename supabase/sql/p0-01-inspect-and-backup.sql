-- P0 step 1: READ-ONLY. Run in Supabase Dashboard -> SQL Editor BEFORE p0-02.
-- Run each query separately and export/save its result (Results pane -> Export -> CSV).
-- Nothing here changes data.

-- 1. Every table in public, and whether Row Level Security is on.
select c.relname as table_name, c.relrowsecurity as rls_enabled, c.relforcerowsecurity as rls_forced
from pg_class c
join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public' and c.relkind = 'r'
order by 1;

-- 2. Current policies (public + storage), human-readable.
select schemaname, tablename, policyname, permissive, roles, cmd, qual, with_check
from pg_policies
where schemaname in ('public', 'storage')
order by schemaname, tablename, policyname;

-- 3. ROLLBACK SCRIPT: the same policies as runnable CREATE statements.
--    Save this output as p0-rollback.sql. To undo p0-02, drop its policies and run these.
select format(
  'create policy %I on %I.%I as %s for %s to %s%s%s;',
  policyname, schemaname, tablename, permissive, cmd,
  array_to_string(roles, ', '),
  case when qual is not null then ' using (' || qual || ')' else '' end,
  case when with_check is not null then ' with check (' || with_check || ')' else '' end
) as recreate_statement
from pg_policies
where schemaname in ('public', 'storage')
order by schemaname, tablename, policyname;

-- 4. Auth accounts. Anything you don't recognise was created while sign-ups were open:
--    delete it in Authentication -> Users after p0-02 is applied.
select id, email, created_at, email_confirmed_at, last_sign_in_at
from auth.users
order by created_at;

-- 5. Storage buckets and whether they are public.
select id, name, public, created_at from storage.buckets order by name;
