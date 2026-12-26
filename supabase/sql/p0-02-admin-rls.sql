-- P0 step 2: admin allowlist + Row Level Security for every table and bucket the site uses.
-- Run in Supabase Dashboard -> SQL Editor AFTER p0-01 (and after saving its outputs).
--
-- BEFORE RUNNING: replace REPLACE_WITH_YOUR_ADMIN_LOGIN_EMAIL (one place, section 1)
-- with the email you sign in to /admin with.
--
-- One transaction: if anything fails (including "no admin matched"), nothing changes.
--
-- Result:
--   * Public site content (9 tables): anyone can read; only admins can write.
--   * blog_posts: anyone can read published posts; only admins see drafts or write.
--   * contact_submissions: anyone can submit; only admins can read/update/delete.
--   * page_views: anyone can insert (analytics); only admins can read/delete.
--   * Storage buckets: anyone can read; only admins can upload/replace/delete.
--   * Any other table in public: RLS on, no policies = unreachable from the browser
--     (service-role scripts still work). Check p0-01 query 1 for tables you didn't expect.
--   * Signed-in users who are NOT in admin_users get read-only access, same as visitors.

begin;

-- 1. Admin allowlist -----------------------------------------------------------------
create table if not exists public.admin_users (
  user_id uuid primary key references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);
alter table public.admin_users enable row level security;
revoke all on public.admin_users from anon, authenticated;  -- read only via is_admin()

insert into public.admin_users (user_id)
select id from auth.users
where lower(email) = lower('REPLACE_WITH_YOUR_ADMIN_LOGIN_EMAIL')
on conflict do nothing;

do $$
begin
  if not exists (select 1 from public.admin_users) then
    raise exception 'No admin user matched that email. Nothing was changed.';
  end if;
end $$;

-- 2. is_admin(): true only for the signed-in user listed in admin_users ---------------
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.admin_users where user_id = (select auth.uid()));
$$;
revoke all on function public.is_admin() from public;
grant execute on function public.is_admin() to anon, authenticated;

-- 3. RLS on for every public table; drop every existing public policy -------------------
--    (policies are OR-ed, so one leftover permissive policy would undo all of this)
do $$
declare r record;
begin
  for r in select tablename from pg_tables where schemaname = 'public' loop
    execute format('alter table public.%I enable row level security', r.tablename);
  end loop;
  for r in select policyname, tablename from pg_policies where schemaname = 'public' loop
    execute format('drop policy %I on public.%I', r.policyname, r.tablename);
  end loop;
end $$;

-- 4. Public content: read for everyone, write for admins --------------------------------
do $$
declare t text;
begin
  foreach t in array array[
    'profile', 'experiences', 'projects', 'skill_groups', 'skills',
    'certifications', 'education', 'beyond_stats', 'goals'
  ] loop
    if to_regclass(format('public.%I', t)) is null then
      raise notice 'skipping missing table %', t;
      continue;
    end if;
    execute format('create policy "public read" on public.%I for select to anon, authenticated using (true)', t);
    execute format(
      'create policy "admin write" on public.%I for all to authenticated '
      'using ((select public.is_admin())) with check ((select public.is_admin()))', t);
  end loop;
end $$;

-- 5. blog_posts, contact_submissions, page_views ----------------------------------------
do $$
begin
  if to_regclass('public.blog_posts') is not null then
    create policy "public read published" on public.blog_posts
      for select to anon, authenticated using (status = 'published');
    create policy "admin all" on public.blog_posts
      for all to authenticated
      using ((select public.is_admin())) with check ((select public.is_admin()));
  end if;

  if to_regclass('public.contact_submissions') is not null then
    create policy "anyone can submit" on public.contact_submissions
      for insert to anon, authenticated with check (true);
    create policy "admin read" on public.contact_submissions
      for select to authenticated using ((select public.is_admin()));
    create policy "admin update" on public.contact_submissions
      for update to authenticated
      using ((select public.is_admin())) with check ((select public.is_admin()));
    create policy "admin delete" on public.contact_submissions
      for delete to authenticated using ((select public.is_admin()));
  end if;

  if to_regclass('public.page_views') is not null then
    create policy "anyone can record a view" on public.page_views
      for insert to anon, authenticated with check (true);
    create policy "admin read" on public.page_views
      for select to authenticated using ((select public.is_admin()));
    create policy "admin delete" on public.page_views
      for delete to authenticated using ((select public.is_admin()));
  end if;
end $$;

-- 6. Storage: read for everyone, write for admins (the site's 5 buckets) ----------------
do $$
declare r record;
begin
  for r in select policyname from pg_policies where schemaname = 'storage' and tablename = 'objects' loop
    execute format('drop policy %I on storage.objects', r.policyname);
  end loop;
end $$;

create policy "public read site buckets" on storage.objects
  for select to anon, authenticated
  using (bucket_id in ('logos', 'cert-images', 'project-images', 'blog-images', 'resumes'));
create policy "admin upload" on storage.objects
  for insert to authenticated
  with check (bucket_id in ('logos', 'cert-images', 'project-images', 'blog-images', 'resumes')
              and (select public.is_admin()));
create policy "admin update" on storage.objects
  for update to authenticated
  using (bucket_id in ('logos', 'cert-images', 'project-images', 'blog-images', 'resumes')
         and (select public.is_admin()))
  with check (bucket_id in ('logos', 'cert-images', 'project-images', 'blog-images', 'resumes')
              and (select public.is_admin()));
create policy "admin delete" on storage.objects
  for delete to authenticated
  using (bucket_id in ('logos', 'cert-images', 'project-images', 'blog-images', 'resumes')
         and (select public.is_admin()));

commit;

-- 7. Check (run after commit) -------------------------------------------------------------
-- Expect: every public table rls_enabled = true, and only the policies created above.
-- select c.relname, c.relrowsecurity from pg_class c join pg_namespace n on n.oid = c.relnamespace
--   where n.nspname = 'public' and c.relkind = 'r' order by 1;
-- select schemaname, tablename, policyname, cmd, roles from pg_policies
--   where schemaname in ('public', 'storage') order by 1, 2, 3;
-- select count(*) as admins from public.admin_users;   -- expect 1
