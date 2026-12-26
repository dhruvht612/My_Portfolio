-- P1 step 1: content refresh (experience dates, new roles, project links, stats, socials).
-- Run in Supabase Dashboard -> SQL Editor AFTER p0-02. One transaction: all or nothing.
--
-- Sources: role dates are from the LinkedIn record supplied for the Dec 2026 audit;
-- repo links were checked against github.com/dhruvht612 (all public) on 2026-12-26.
-- Review every value before running. The src/data/* fallback mirrors these changes.

begin;

-- 1. Drop the stale "· N mos" durations (the site computes dates itself) ----------------
update public.experiences
set date_range = regexp_replace(date_range, '\s*·.*$', ''), updated_at = now()
where date_range like '%·%';

-- 2. End roles that are still marked "Present" -----------------------------------------
update public.experiences set date_range = 'Nov 2025 - Sep 2026', updated_at = now()
  where id = '8960700b-1c5a-40e7-bed1-607772ef7fbe';  -- GSA, Upper Year Representative
update public.experiences set date_range = 'Dec 2025 - Apr 2026', updated_at = now()
  where id = '4ab258b9-9828-4ec8-9079-c9dd66267b9c';  -- CITech OTU, Director of External Relations
update public.experiences set date_range = 'Oct 2025 - Apr 2026', updated_at = now()
  where id = 'ef52abf1-d853-4a14-8e16-545f09ba266f';  -- OTSU Volunteer
update public.experiences set date_range = 'Aug 2025 - Apr 2026', updated_at = now()
  where id = 'c5bb303e-8327-47a5-bd62-707b51e2c6c6';  -- OTSUFest Influencer
update public.experiences set date_range = 'Jun 2025 - Aug 2026', updated_at = now()
  where id = 'f4cfcc2b-06bc-45fc-9a08-8bf4ba280df9';  -- OTU GDSC, Vice President of Events
update public.experiences set date_range = 'Sep 2025 - Nov 2026', updated_at = now()
  where id = '7903d214-0e93-459d-8602-94f95c4681b3';  -- Atrangi Eventz, University Representative

-- 3. Add the missing roles (descriptions left empty: fill them in from Admin -> Experience) --
update public.experiences set display_order = display_order + 4, updated_at = now();

insert into public.experiences (organization, employment_type, role_title, date_range, display_order, is_featured)
values
  ('TD',       'Internship', 'Software Engineer Intern',    'Winter 2027 - Incoming', 0, true),
  ('ZenduIT',  'Internship', 'AI Enablement Lead',          'Sep 2026 - Oct 2026',    1, false),
  ('ZenduIT',  'Internship', 'AI Product Developer Intern', 'Jun 2026 - Sep 2026',    2, false),
  ('OTU GDSC', null,         'Technology Director',         'Sep 2026 - Present',     3, false);

-- 4. Project links (checked: all repos public). Trail and Before the Appointment stay '#'. --
update public.projects set code_url = 'https://github.com/dhruvht612/Wisely', updated_at = now()
  where id = '4825f9c2-cdfc-44b7-9041-b0a2c0990912';
update public.projects set code_url = 'https://github.com/dhruvht612/QR-Code-Generator-Node.js-CLI-App-', updated_at = now()
  where id = 'c3a9fb33-3308-4299-9aca-96ff04581d3a';
update public.projects set code_url = 'https://github.com/dhruvht612/File-Compression-Tool', updated_at = now()
  where id = '0965d0e7-c9c7-4b73-8a5d-9492c66b9c84';
update public.projects set code_url = 'https://github.com/dhruvht612/Book_Catalog_System_Aplication', updated_at = now()
  where id = '86ebffb4-e94f-4337-8add-db8405a77545';
update public.projects set code_url = 'https://github.com/dhruvht612/farmflight-ai', updated_at = now()
  where id = '99eed6f9-65ff-45c0-80db-d194ea7eed98';
update public.projects set code_url = 'https://github.com/dhruvht612/Internix-AI-Internship-Copilot', updated_at = now()
  where id = '2c01a66e-4699-42af-b5dc-07dc6fcded1c';
update public.projects
  set code_url = 'https://github.com/dhruvht612/Connectly',
      live_url = 'https://connectly-kappa-umber.vercel.app', updated_at = now()
  where id = '7b72faf0-1c25-44cf-83c3-55f9ea440d29';

-- 5. Stats: only countable ones (14 rows above minus the incoming TD term = 13 roles; 9 orgs) --
update public.beyond_stats set label = 'Roles Held',    value = '13',  icon = 'Crown'         where id = 'c33b68de-ff2a-49fe-a642-123b24221574';
update public.beyond_stats set label = 'Organizations', value = '9',   icon = 'UsersRound'    where id = '4eed9dd4-6b96-487d-aeef-ce73a4ddc84c';
update public.beyond_stats set label = 'GDG Events',    value = '10+', icon = 'CalendarRange' where id = 'bd420d54-4b69-4fb3-921e-2442447a701c';
delete from public.beyond_stats where id = '3a4b4d06-2ce6-40ce-a9be-75d7d1a4dc3f';  -- "100% Passion & Drive"

-- 6. Socials: drop Instagram --------------------------------------------------------------
update public.profile set social_links = social_links - 'instagram', updated_at = now();

commit;

-- 7. Optional, NOT run above (needs your wording / confirmation) --------------------------
-- Education progress: 75% today; Jun 2024 -> Apr 2028 is ~65% as of Dec 2026.
-- update public.education set progress_percent = 65 where id = 'a7e2658d-6aa5-43c6-951c-f1cfecb6cde3';
--
-- Short-term goal "Land a strong software or research internship by 2026" is done (TD).
-- Edit it in Admin -> Goals, or tell me the new wording and I'll write the SQL.

-- 8. Check ---------------------------------------------------------------------------------
-- select role_title, organization, date_range, display_order from public.experiences order by display_order;
-- select title, code_url, live_url from public.projects order by display_order;
-- select label, value from public.beyond_stats order by display_order;
