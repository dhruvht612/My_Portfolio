-- Analytics tracking: optional details on page_views, and a table for interactions.
-- Run in the Supabase SQL editor BEFORE the new usePageView.js is deployed: an insert that names a
-- missing column is refused, and visits would stop being recorded. Safe to run twice.
-- Nothing here identifies a person: no network address, no name, no full browser string.

begin;

alter table public.page_views
  add column if not exists browser text,
  add column if not exists os text,
  add column if not exists screen_width integer,
  add column if not exists country text,
  add column if not exists region text,
  add column if not exists city text,
  add column if not exists utm_source text,
  add column if not exists utm_medium text,
  add column if not exists utm_campaign text;

-- Anyone may insert, so keep each value small. "not valid" leaves the rows already there alone.
alter table public.page_views drop constraint if exists page_views_details_small;
alter table public.page_views add constraint page_views_details_small check (
  coalesce(length(os), 0) <= 20 and coalesce(length(country), 0) <= 2
  and coalesce(length(region), 0) <= 60 and coalesce(length(city), 0) <= 80
  and coalesce(length(utm_source), 0) <= 80 and coalesce(length(utm_medium), 0) <= 80 and coalesce(length(utm_campaign), 0) <= 80
  and coalesce(screen_width, 1) between 1 and 20000
) not valid;

create table if not exists public.site_events (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  visitor_id text not null check (length(visitor_id) <= 64),
  name text not null check (name ~ '^[a-z][a-z_]{1,39}$'),
  label text check (length(label) <= 120),
  value integer check (value between 0 and 100),
  path text not null check (length(path) <= 200)
);
create index if not exists site_events_created_at_idx on public.site_events (created_at desc);

alter table public.site_events enable row level security;
drop policy if exists "anyone can record an event" on public.site_events;
drop policy if exists "admin read" on public.site_events;
drop policy if exists "admin delete" on public.site_events;
create policy "anyone can record an event" on public.site_events
  for insert to anon, authenticated with check (true);
create policy "admin read" on public.site_events
  for select to authenticated using ((select public.is_admin()));
create policy "admin delete" on public.site_events
  for delete to authenticated using ((select public.is_admin()));

-- Visitors may add an event but not choose its time.
revoke all on public.site_events from anon, authenticated;
grant insert (visitor_id, name, label, value, path) on public.site_events to anon, authenticated;
grant select, delete on public.site_events to authenticated;

commit;

-- Check: should list the nine columns, then one table with row security on.
select column_name from information_schema.columns where table_schema = 'public' and table_name = 'page_views'
  and column_name in ('browser', 'os', 'screen_width', 'country', 'region', 'city', 'utm_source', 'utm_medium', 'utm_campaign');
select relname, relrowsecurity from pg_class where oid = 'public.site_events'::regclass;
