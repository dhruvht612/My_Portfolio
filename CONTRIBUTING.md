# Contributing

Thanks for taking a look. This repo is a personal portfolio, so the **content** (bio, projects, roles, dates) is mine and isn't open for changes. Everything else is fair game:

- Bug fixes (public site, admin console, `/api/github`)
- Accessibility and performance improvements (the WebGL city especially)
- Engine, fallback and mobile fixes in `src/components/futuristic/`
- Tests, docs, CI and tooling

If you plan something bigger than a bug fix, open an issue first so we can agree on the approach before you write it.

Found a security problem? Don't open an issue — see [SECURITY.md](SECURITY.md).

## Setup

Requirements: **Node 22** (`.nvmrc`) and npm.

```bash
git clone https://github.com/dhruvht612/My_Portfolio.git
cd My_Portfolio
npm install
npm run dev          # http://localhost:5173
```

No Supabase project is needed. Without `VITE_SUPABASE_URL` / `VITE_SUPABASE_ANON_KEY` the public site renders from `src/data/*` and the contact form shows as offline. To work on the admin console or the live data path, copy `.env.example` to `.env.local` and point it at your own Supabase project.

## Workflow

1. Fork, then branch from `main`: `feat/short-name`, `fix/short-name`, `docs/short-name`.
2. Keep changes small and focused; one concern per PR.
3. Run the same checks CI runs, in this order:

   ```bash
   npm run lint:ci      # warning count is pinned; don't add new warnings
   npm run test:run
   npm run build
   npm run size         # bundle budget + leaked-key scan (needs dist/)
   ```

4. Open a PR against `main` describing what changed and how you tested it. Add before/after screenshots for UI changes.

### Commit messages

Use [Conventional Commits](https://www.conventionalcommits.org/) as the history does: `feat(api): …`, `fix(city): …`, `docs: …`, `test: …`, `chore(deps): …`.

## Conventions

- **Tests** are co-located with source (`*.test.jsx`, `*.smoke.test.jsx`). Add or update one when you change logic.
- **Admin forms and Zod schemas** (`src/schemas/`) mirror each other. Change both together.
- **Database changes** go in a new file under `supabase/sql/` (or `supabase/migrations/`), written as plain SQL that can be reviewed and run in the Supabase SQL editor. Every table needs RLS.
- **Secrets**: only `VITE_*` values reach the browser. Never import `SUPABASE_SERVICE_ROLE_KEY` or `GITHUB_TOKEN` into `src/`.
- **CSS load order** in `src/main.jsx` is load-bearing; don't reorder it.
- **three.js** is vendored at `public/kage/three.min.js` with an immutable cache header. Rename the file if you upgrade it.
- **Bundle growth**: if a PR intentionally grows a chunk, run `npm run size -- --update` and explain why in the PR.

More detail on architecture and gotchas: [AGENTS.md](AGENTS.md).

## Fork PRs

Fork PRs don't receive repository secrets, so CI builds the static-fallback variant. That's expected and the build should still pass. Don't switch workflows to `pull_request_target` to get around it.

## AI-assisted contributions

Fine to use. You're responsible for every line you submit, so read it, run the checks and make sure the PR description is accurate. `AGENTS.md` and `CLAUDE.md` hold the context coding agents need.

## License

By contributing you agree that your contributions are licensed under the [MIT License](LICENSE).
