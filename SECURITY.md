# Security Policy

## Supported versions

Only the `main` branch and the live site at [thakardhruv.me](https://www.thakardhruv.me/) are supported. Older commits and forks are not patched.

## Reporting a vulnerability

**Please don't open a public issue.** Report privately through GitHub:

**[Security → Report a vulnerability](https://github.com/dhruvht612/My_Portfolio/security/advisories/new)**

Include what you found, where (URL, route or file), steps to reproduce, and the impact you think it has. A proof of concept helps.

This is a personal project maintained by one person, so responses are best effort:

- Acknowledgement within **7 days**
- An initial assessment, and a fix or plan, within **30 days** for confirmed issues
- Credit in the advisory if you'd like it

Please give me a reasonable chance to fix an issue before disclosing it publicly.

## Scope

In scope:

- The live site and its routes, including `/admin/*` and `/api/github`
- Authentication, admin authorization and Supabase Row Level Security policies
- Secrets leaked in the repository, its history or the built bundle
- XSS, injection or data exposure through the CMS (markdown rendering, uploads, contact form)

Out of scope:

- The Supabase **anon key** and project URL in the client bundle. They are public by design; RLS is the access control.
- Denial of service, volumetric or rate-limit testing against production
- Social engineering, phishing or physical attacks
- Findings in third-party services (Supabase, Vercel, GitHub) themselves. Report those to the vendor.
- Missing security headers or best-practice notes without a demonstrated impact

Do not access, modify or delete data that isn't yours, and stop testing as soon as you've confirmed an issue.

## Security model

For reviewers, how the pieces are meant to fit together:

- **The browser only holds public credentials.** `VITE_SUPABASE_ANON_KEY` is embedded in the bundle; Row Level Security on every table and storage bucket is the real gate.
- **Admin is an allowlist, not "any signed-in user."** Writes require the user's id in `public.admin_users`, checked by the `is_admin()` function in RLS policies (`supabase/sql/p0-02-admin-rls.sql`). The UI check in `useAuth` / `ProtectedRoute` is convenience only.
- **Public write paths are insert-only.** Visitors can insert into `contact_submissions` and `page_views` but can't read them back.
- **Server secrets stay server-side.** `SUPABASE_SERVICE_ROLE_KEY` is used only by local Node scripts in `src/scripts/`. `GITHUB_TOKEN` lives only in the `/api/github` Vercel function's environment. `npm run size` fails the build if a service-role key shows up in `dist/`.
- **Dependencies** are watched by Dependabot and an `npm audit` workflow.
