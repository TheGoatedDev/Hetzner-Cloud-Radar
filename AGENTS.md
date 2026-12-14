<!-- BEGIN:nextjs-agent-rules -->
# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` before writing any code. Heed deprecation notices.
<!-- END:nextjs-agent-rules -->

# Deploy

Production runs on Coolify (project "Hetzner Cloud Radar"). Push to `main` deploys the web app. No GitHub Actions deploy.

- Web app: Railpack build, `pnpm build`. Coolify scheduled tasks call `/api/internal/poll` (every 5 min) and `/api/internal/discovery` (daily) with `CRON_SECRET`.
- Database: Coolify standalone Postgres 17 in the same project, daily `pg_dump` to S3. Web app and worker get `DATABASE_URL` (internal hostname). Reach it from a laptop with an SSH tunnel to the Coolify host; it is never public.
- Migrations run after each web app deploy: Coolify's post-deployment command is `node scripts/migrate.mjs`. New code is live for a few seconds before the migration lands, so keep migrations additive (new tables or nullable columns), or run `pnpm db:migrate` against production before merging.
- Archive: web app gets `ARCHIVE_S3_*` for a private Hetzner Object Storage bucket. It may share the `pg_dump` bucket: set `ARCHIVE_S3_PREFIX` (e.g. `radar-archive`) so keys stay apart. Do not change the prefix later: `data_archives` stores keys without it. Without them the poll skips archiving and pruning, so the DB grows.
- Snipe worker: separate Coolify app from `worker/Dockerfile` (build context: repo root). Exactly one replica. Only the worker gets `SNIPE_SEALING_PRIVATE_KEY`; never give it to the web app.
