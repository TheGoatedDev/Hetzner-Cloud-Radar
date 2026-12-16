<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

# Deploy

Production runs on Coolify (project "Hetzner Cloud Radar"). Push to `main` deploys the web app. No GitHub Actions deploy.

- Web app: Railpack build, `pnpm build`. Coolify scheduled tasks call `/api/internal/poll` (every 5 min) and `/api/internal/discovery` (daily) with `CRON_SECRET`.
- Database: Coolify standalone Postgres 17 in the same project, daily `pg_dump` to S3. Web app and worker get `DATABASE_URL` (internal hostname). Reach it from a laptop with an SSH tunnel to the Coolify host; it is never public.
- Migrations run after each web app deploy: Coolify's post-deployment command is `node scripts/migrate.mjs`. New code is live for a few seconds before the migration lands, so keep migrations additive (new tables or nullable columns), or run `pnpm db:migrate` against production before merging.
- Archive: web app gets `ARCHIVE_S3_*` for a private Hetzner Object Storage bucket. It may share the `pg_dump` bucket: set `ARCHIVE_S3_PREFIX` (e.g. `radar-archive`) so keys stay apart. Do not change the prefix later: `data_archives` stores keys without it. Without them the poll skips archiving and pruning, so the DB grows.
- IndexNow: set `INDEXNOW_KEY` (32 hex chars, e.g. `openssl rand -hex 16`) on the web app. It is public: served at `/indexnow-key.txt`. When a poll sees a stock flip, it pings Bing/Yandex with the home page, `/dispatches` and each changed server page. Unset = off.
- Tracing: web app and worker export OTLP traces to the shared SigNoz (`https://otel.thegoated.dev`, basic auth) when `OTEL_EXPORTER_OTLP_ENDPOINT` and `OTEL_EXPORTER_OTLP_HEADERS` are set (see `env.example`). One wide event (root span) per request, poll, tick and purge; add fields with `event.set()` from `src/lib/telemetry/event.ts`, declaring each `app.*` key in `src/lib/telemetry/fields.ts`. Turn on Coolify's "Include Source Commit in Build" so `SOURCE_COMMIT` becomes `service.version`.
- Snipe worker: separate Coolify app from `worker/Dockerfile` (build context: repo root). Exactly one replica. Only the worker gets `SNIPE_SEALING_PRIVATE_KEY`; never give it to the web app. Both get `FEEDBACK_JWT_SECRET`.

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
