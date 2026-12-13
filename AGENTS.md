<!-- BEGIN:nextjs-agent-rules -->
# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` before writing any code. Heed deprecation notices.
<!-- END:nextjs-agent-rules -->

# Deploy

Production runs on Coolify (project "Hetzner Cloud Radar"). Push to `main` deploys the web app. No GitHub Actions deploy.

- Web app: Railpack build, `pnpm build`. Coolify scheduled tasks call `/api/internal/poll` (every 20 min) and `/api/internal/discovery` (daily) with `CRON_SECRET`.
- Migrations are not run by the build. Run `pnpm db:migrate` against production before deploying a change that adds one.
- Snipe worker: separate Coolify app from `worker/Dockerfile` (build context: repo root). Exactly one replica. Only the worker gets `SNIPE_SEALING_PRIVATE_KEY`; never give it to the web app.
