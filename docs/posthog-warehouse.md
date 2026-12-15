# PostHog data warehouse

PostHog does not connect to the production Postgres, which is only reachable inside Coolify.
So the web app exposes the tables over HTTP and PostHog imports them as a Custom REST source.

## Endpoint

`GET /api/internal/warehouse/<table>?after=<cursor>&limit=<n>` with `Authorization: Bearer $WAREHOUSE_EXPORT_TOKEN`.

- Response: `{ "data": [...], "next_cursor": <opaque string> | null }`. Pages are keyset on the primary key, so rows deleted mid-sync
  do not shift later rows off a page. `null` means the last page. `limit` is capped at 1000.
- Without `WAREHOUSE_EXPORT_TOKEN` set, every request gets a 401.
- The exported tables and columns are listed in `src/lib/warehouse-export.ts`. Nothing else leaves the database.
  `session`, `account` and `verification` are not exported. User names and emails, sealed tokens, token hints,
  snipe `config`, `status_reason` and `sealed_user_data`, and Resend email ids are not exported either.

To export a new table or column, add it to `WAREHOUSE_TABLES` and to `docs/posthog-warehouse-manifest.json`.
Then update the source's manifest in PostHog.

## Setup

1. Generate a token: `openssl rand -hex 32`. Set it as `WAREHOUSE_EXPORT_TOKEN` on the Coolify web app, then redeploy.
2. In PostHog, create a Custom source from `docs/posthog-warehouse-manifest.json`. Pass the token as `auth_token`.
   Never put the token in the manifest.
3. Use the prefix `radar`. PostHog adds `custom` for a Custom source, so tables appear in HogQL as `radarcustom_<table>`,
   for example `radarcustom_hosted_snipes`.

Every table syncs by full refresh, because the endpoint has no `since` filter. Row counts are small, so this is cheap.
Add an incremental cursor when `stock_events` or `hosted_snipe_events` get large.

## Joining to events

Signed-in users are identified by user id. Join their events with `events.distinct_id = radarcustom_user.id`.
For joins across merged identities, go through the `person_distinct_ids` table instead.
Newsletter subscribers are identified by email, which is not exported.

## Snipe dashboard

The PostHog dashboard "Hosted snipes" (tag `snipes`) watches the snipe worker. To rebuild it, create these insights:

| Tile | Query |
| --- | --- |
| Worker heartbeats | Trend, `snipe_worker_heartbeat` count per hour, last 24h. Expect 12 an hour. |
| Active snipes | Trend, `snipe_worker_heartbeat` max of `active_snipes` per hour. |
| Rate limit headroom | Trend, `snipe_worker_heartbeat` min of `rate_limit_remaining` per hour. |
| Claim win rate | Trend, `snipe_worker_tick` A = sum of `claims`, B = sum of `lost_races`, formula `A / (A + B)` per day. |
| Claim latency | Trend, `snipe_worker_tick` median and max of `claim_latency_ms_max` per day. |
| Snipe failures | Trend, `snipe_fatal` and `snipe_invalid` count per day. |
| Snipes created | Trend, `snipe_created` count per day, broken down by `dry_run`. |
| Demand by server type | SQL below. |
| Bought by candidate | Trend, `snipe_claim` count broken down by `candidate`, bar per value. |
| Wait to first claim | SQL below. |

```sql
-- Demand by server type
SELECT arrayJoin(JSONExtract(ifNull(toString(properties.server_types), '[]'), 'Array(String)')) AS server_type,
       count() AS snipes
FROM events
WHERE event = 'snipe_created' AND {filters}
GROUP BY server_type ORDER BY snipes DESC LIMIT 1000
```

```sql
-- Wait to first claim: live snipes, all time. Includes paused time.
SELECT count() AS snipes,
       round(quantile(0.5)(wait_h), 2) AS p50_hours,
       round(quantile(0.9)(wait_h), 2) AS p90_hours,
       round(quantile(0.99)(wait_h), 2) AS p99_hours
FROM (
    SELECT s.id AS id,
           dateDiff('second', parseDateTimeBestEffort(s.created_at), min(parseDateTimeBestEffort(e.at))) / 3600 AS wait_h
    FROM radarcustom_hosted_snipes AS s
    INNER JOIN radarcustom_hosted_snipe_events AS e ON e.snipe_id = s.id
    WHERE e.kind = 'claim' AND s.dry_run = false
    GROUP BY s.id, s.created_at
)
```

Alert: on "Worker heartbeats", email when the value is below 1 for an hour. Create it only once the worker sends heartbeats.
