/**
 * Every key event.set() accepts. Add a line here in the same change as the code that sets it.
 * Search for an existing key with the same meaning first; never rename or retype a key in production.
 */
export interface EventFields {
    "user.id": string;
    "error.type": string;
    "app.error.code": string;

    "app.cron.name": string;

    // Availability poll (/api/internal/poll)
    "app.poll.run_id": string;
    "app.poll.status": "success" | "failed";
    "app.poll.inserted_observation_count": number;
    "app.poll.current_updated_count": number;
    "app.poll.unknown_family_count": number;
    "app.poll.attempted_dispatch_count": number;
    "app.poll.sent_dispatch_count": number;

    // Server family discovery (/api/internal/discovery)
    "app.discovery.discovered_count": number;
    "app.discovery.unknown_family_count": number;

    // Snipe worker tick
    "app.snipe.active_count": number;
    "app.snipe.checked_count": number;
    "app.snipe.invalid_count": number;
    "app.snipe.sighting_count": number;
    "app.snipe.claim_count": number;
    "app.snipe.lost_race_count": number;
    "app.snipe.fatal_count": number;
    "app.snipe.claim_latency_ms_max": number;
    "app.hcloud.rate_limit_remaining": number;
    "app.hcloud.rate_limited": boolean;

    // Snipe worker purge
    "app.connection.purged_count": number;

    // Rollups, written by the span processor
    "app.http_client.call_count": number;
    "app.http_client.duration_ms": number;
}
