@AGENTS.md

## Claude-specific rules

- **Never use `SUPABASE_SERVICE_ROLE_KEY`** from a session. Database changes are written as SQL files in `supabase/sql/`, shown to the owner, and run by them in the Supabase dashboard.
- **Show the diff (or SQL) before applying** anything that changes content, data or git history. Small commits; never push, force-push or merge without an explicit go-ahead.
- **Never invent content.** Projects, metrics, dates, roles and awards come from the owner or existing data. Base contribution claims on `git shortlog`; don't overclaim.
- **No phone numbers anywhere** in the repo, data or built site. Email is fine.
- **Former employers**: don't feature or link their repositories, and keep customer names generic.
- Content and data changes end with a "Needs my input" list of anything left unconfirmed.
