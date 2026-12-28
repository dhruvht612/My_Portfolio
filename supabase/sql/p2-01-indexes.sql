-- P2 step 1: indexes for the two tables that grow with traffic.
-- Run in Supabase Dashboard -> SQL Editor. Safe to re-run; changes no data.
--
-- The content tables (projects, skills, experiences, ...) are skipped on purpose:
-- the site reads every row of them, so Postgres would ignore an index there.

-- /admin analytics + dashboard: date-range filters on viewed_at
create index if not exists page_views_viewed_at_idx
  on public.page_views (viewed_at);

-- /admin/messages: newest first
create index if not exists contact_submissions_received_at_idx
  on public.contact_submissions (received_at desc);

analyze public.page_views;
analyze public.contact_submissions;

-- Check: both new indexes should be listed.
select tablename, indexname, indexdef
from pg_indexes
where schemaname = 'public' and tablename in ('page_views', 'contact_submissions')
order by 1, 2;
