# PostHog data warehouse

PostHog has no source for Turso table rows. Its Turso connector only syncs account metadata.
So the web app exposes the tables over HTTP and PostHog imports them as a Custom REST source.

## Endpoint

`GET /api/internal/warehouse/<table>?offset=<n>&limit=<n>` with `Authorization: Bearer $WAREHOUSE_EXPORT_TOKEN`.

- Response: `{ "data": [...], "total": <row count> }`. Rows are ordered by `rowid`. `limit` is capped at 1000.
- Without `WAREHOUSE_EXPORT_TOKEN` set, every request gets a 401.
- The exported tables and columns are listed in `src/lib/warehouse-export.ts`. Nothing else leaves the database.
  `session`, `account` and `verification` are not exported. User names and emails, sealed tokens, token hints,
  snipe `config` and `sealed_user_data`, and Resend email ids are not exported either.

To export a new table or column, add it to `WAREHOUSE_TABLES` and to `docs/posthog-warehouse-manifest.json`.
Then update the source's manifest in PostHog.

## Setup

1. Generate a token: `openssl rand -hex 32`. Set it as `WAREHOUSE_EXPORT_TOKEN` on the Coolify web app, then redeploy.
2. In PostHog, create a Custom source from `docs/posthog-warehouse-manifest.json`. Pass the token as `auth_token`.
   Never put the token in the manifest.
3. Use the prefix `radar`. Tables then appear in HogQL as `radar_<table>`, for example `radar_hosted_snipes`.

Every table syncs by full refresh, because the endpoint has no `since` filter. Row counts are small, so this is cheap.
Add an incremental cursor when `stock_events` or `hosted_snipe_events` get large.

## Joining to events

Signed-in users are identified by user id, so `radar_user.id` and the `user_id` columns join to `person.distinct_id`.
Newsletter subscribers are identified by email, which is not exported.
