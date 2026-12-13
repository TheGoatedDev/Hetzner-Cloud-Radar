<!-- BEGIN:nextjs-agent-rules -->
# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` before writing any code. Heed deprecation notices.
<!-- END:nextjs-agent-rules -->

# Deploy

Production runs on Coolify (project "Hetzner Cloud Radar"). Push to `main` deploys the web app. No GitHub Actions deploy.

- Web app: Railpack build, `pnpm build`. Coolify scheduled tasks call `/api/internal/poll` (every 20 min) and `/api/internal/discovery` (daily) with `CRON_SECRET`.
- Migrations run after each web app deploy: Coolify's post-deployment command is `node scripts/migrate.mjs`. New code is live for a few seconds before the migration lands, so keep migrations additive (new tables or nullable columns), or run `pnpm db:migrate` against production before merging.
- Snipe worker: separate Coolify app from `worker/Dockerfile` (build context: repo root). Exactly one replica. Only the worker gets `SNIPE_SEALING_PRIVATE_KEY`; never give it to the web app.
