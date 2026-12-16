// Hosted snipe worker. Run exactly one replica: two would race on Claim counts.

import { setTimeout as sleep } from "node:timers/promises";
import { registerInstrumentations } from "@opentelemetry/instrumentation";
import { UndiciInstrumentation } from "@opentelemetry/instrumentation-undici";
import { drizzle } from "drizzle-orm/postgres-js";
import {
    createHcloud,
    HcloudError,
    nextDelay,
    rateLimitedDelay,
} from "hcloud-snipe";
import postgres from "postgres";
import * as schema from "../../src/lib/db/schema";
import { captureServer } from "../../src/lib/posthog-server";
import { event, withEvent } from "../../src/lib/telemetry/event";
import { startTelemetry } from "../../src/lib/telemetry/sdk";
import { sendNotice, sendPurgeNotice } from "./alerts";
import { importSealingKeys } from "./open";
import { purgeIdleConnections } from "./purge";
import { newWorkerState, tick } from "./tick";

function must(name: string): string {
    const value = process.env[name];
    if (!value) {
        console.error(`${name} is not set`);
        process.exit(2);
    }
    return value;
}

const telemetry = startTelemetry("hetzner-cloud-radar-worker");
// Outbound fetch spans only inside a tick or purge event; undici records no headers by default.
if (telemetry) {
    registerInstrumentations({
        instrumentations: [
            new UndiciInstrumentation({ requireParentforSpans: true }),
        ],
    });
}

const INTERVAL_MS = Number(process.env.SNIPE_POLL_INTERVAL_MS ?? 5000);
const baseUrl = process.env.HCLOUD_API_BASE;

const db = drizzle(postgres(must("DATABASE_URL"), { max: 2 }), { schema });
const keys = await importSealingKeys(
    must("SNIPE_SEALING_PRIVATE_KEY"),
    must("SNIPE_SEALING_PUBLIC_KEY"),
);
const radar = createHcloud({
    token: must("HETZNER_API_TOKEN"),
    ...(baseUrl ? { baseUrl } : {}),
});
const hcloudFor = (token: string) =>
    createHcloud({ token, ...(baseUrl ? { baseUrl } : {}) });
const state = newWorkerState();
const pendingCaptures = new Set<Promise<void>>();
const track = (p: Promise<void>) => {
    const settled: Promise<void> = p
        .catch(() => {})
        .finally(() => pendingCaptures.delete(settled));
    pendingCaptures.add(settled);
};

let stopping = false;
for (const sig of ["SIGINT", "SIGTERM"] as const) {
    process.on(sig, () => {
        stopping = true;
    });
}

const PURGE_EVERY_MS = 60 * 60 * 1000;
let lastPurge = 0;
// Idle ticks send nothing, so this is what tells PostHog the worker is alive.
const HEARTBEAT_EVERY_MS = 5 * 60 * 1000;
let lastHeartbeat = 0;

console.error(`snipe worker: polling every ${INTERVAL_MS / 1000}s`);
while (!stopping) {
    const started = Date.now();
    let delay = INTERVAL_MS;
    if (started - lastPurge >= PURGE_EVERY_MS) {
        lastPurge = started;
        try {
            await withEvent(
                "cron purge_idle_connections",
                { "app.cron.name": "purge_idle_connections" },
                async () => {
                    const purgedList = await purgeIdleConnections(db);
                    event.set({
                        "app.connection.purged_count": purgedList.length,
                    });
                    for (const purged of purgedList) {
                        await captureServer("hetzner_connection_purged");
                        await sendPurgeNotice(purged).catch((error) =>
                            console.error(
                                `purge email failed: ${(error as Error).message}`,
                            ),
                        );
                    }
                },
            );
        } catch (error) {
            console.error(`purge failed: ${describe(error)}`);
        }
    }
    try {
        const result = await withEvent(
            "cron snipe_tick",
            { "app.cron.name": "snipe_tick" },
            async () => {
                const tickResult = await tick({
                    db,
                    keys,
                    radar,
                    hcloudFor,
                    state,
                    notify: async (notice) => {
                        // Fire and forget: analytics must not slow the claim path. Drained on shutdown.
                        // Own event: the capture can outlive the tick, whose rollup would miss it.
                        track(
                            withEvent("posthog capture", {}, () =>
                                captureServer(`snipe_${notice.kind}`, {
                                    snipe_id: notice.snipeId,
                                    candidate: notice.candidate,
                                }),
                            ),
                        );
                        await sendNotice(notice, db);
                    },
                }).catch((error) => {
                    if (error instanceof HcloudError && error.status === 429)
                        event.set({ "app.hcloud.rate_limited": true });
                    throw error;
                });
                const remaining = radar.rateLimit()?.remaining;
                event.set({
                    "app.snipe.active_count": tickResult.activeSnipes,
                    "app.snipe.checked_count": tickResult.checked,
                    "app.snipe.invalid_count": tickResult.invalid,
                    "app.snipe.sighting_count": tickResult.sightings,
                    "app.snipe.claim_count": tickResult.claims,
                    "app.snipe.lost_race_count": tickResult.lostRaces,
                    "app.snipe.fatal_count": tickResult.fatal,
                    ...(tickResult.claimLatencyMs.length && {
                        "app.snipe.claim_latency_ms_max": Math.max(
                            ...tickResult.claimLatencyMs,
                        ),
                    }),
                    ...(remaining !== undefined && {
                        "app.hcloud.rate_limit_remaining": remaining,
                    }),
                });
                return tickResult;
            },
        );
        const rateLimit = radar.rateLimit();
        delay = nextDelay(INTERVAL_MS, rateLimit);
        if (started - lastHeartbeat >= HEARTBEAT_EVERY_MS) {
            lastHeartbeat = started;
            track(
                captureServer("snipe_worker_heartbeat", {
                    active_snipes: result.activeSnipes,
                    rate_limit_remaining: rateLimit?.remaining,
                }),
            );
        }
        if (
            result.checked +
                result.sightings +
                result.invalid +
                result.claims +
                result.fatal >
            0
        ) {
            // One wide event per tick that did something; idle ticks stay out of PostHog.
            await captureServer("snipe_worker_tick", {
                duration_ms: Date.now() - started,
                active_snipes: result.activeSnipes,
                checked: result.checked,
                invalid: result.invalid,
                sightings: result.sightings,
                claims: result.claims,
                lost_races: result.lostRaces,
                fatal: result.fatal,
                claim_latency_ms_max: result.claimLatencyMs.length
                    ? Math.max(...result.claimLatencyMs)
                    : undefined,
                rate_limit_remaining: rateLimit?.remaining,
            });
        }
    } catch (error) {
        if (error instanceof HcloudError && error.status === 429) {
            delay = rateLimitedDelay(INTERVAL_MS, radar.rateLimit());
            console.error(
                `rate limited, next tick in ${Math.round(delay / 1000)}s`,
            );
        } else {
            // Drizzle wraps driver errors; the real reason lives in `cause`.
            console.error(`tick failed: ${describe(error)}`);
        }
    }
    await sleep(Math.max(0, delay - (Date.now() - started)));
}
await Promise.allSettled(pendingCaptures);
await telemetry?.shutdown();
process.exit(0);

function describe(error: unknown): string {
    if (!(error instanceof Error)) return String(error);
    return error.cause
        ? `${error.message}\ncause: ${describe(error.cause)}`
        : error.message;
}
