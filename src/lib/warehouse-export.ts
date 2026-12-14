// Read-only table export for the PostHog Custom REST source.
// Only the columns listed here leave the database. Secrets, sealed values and PII stay out.
import { createHash, timingSafeEqual } from "node:crypto";
import { sql } from "drizzle-orm";
import type { getDb } from "./db/client";
import * as s from "./db/schema";

type Db = Awaited<ReturnType<typeof getDb>>;

export const WAREHOUSE_TABLES = {
    user: {
        table: s.user,
        columns: {
            id: s.user.id,
            email_verified: s.user.emailVerified,
            created_at: s.user.createdAt,
            updated_at: s.user.updatedAt,
        },
    },
    hetzner_connections: {
        table: s.hetznerConnections,
        columns: {
            id: s.hetznerConnections.id,
            user_id: s.hetznerConnections.userId,
            created_at: s.hetznerConnections.createdAt,
            last_active_at: s.hetznerConnections.lastActiveAt,
            purged_at: s.hetznerConnections.purgedAt,
        },
    },
    hosted_snipes: {
        table: s.hostedSnipes,
        columns: {
            id: s.hostedSnipes.id,
            user_id: s.hostedSnipes.userId,
            connection_id: s.hostedSnipes.connectionId,
            count: s.hostedSnipes.count,
            dry_run: s.hostedSnipes.dryRun,
            status: s.hostedSnipes.status,
            created_at: s.hostedSnipes.createdAt,
            updated_at: s.hostedSnipes.updatedAt,
        },
    },
    hosted_snipe_events: {
        table: s.hostedSnipeEvents,
        columns: {
            id: s.hostedSnipeEvents.id,
            snipe_id: s.hostedSnipeEvents.snipeId,
            kind: s.hostedSnipeEvents.kind,
            candidate: s.hostedSnipeEvents.candidate,
            at: s.hostedSnipeEvents.at,
        },
    },
    marketing_dispatch_sends: {
        table: s.marketingDispatchSends,
        columns: {
            dispatch_id: s.marketingDispatchSends.dispatchId,
            event_state: s.marketingDispatchSends.eventState,
            scope: s.marketingDispatchSends.scope,
            status: s.marketingDispatchSends.status,
            recipient_count: s.marketingDispatchSends.recipientCount,
            sent_at: s.marketingDispatchSends.sentAt,
            created_at: s.marketingDispatchSends.createdAt,
            updated_at: s.marketingDispatchSends.updatedAt,
        },
    },
    stock_events: {
        table: s.stockEvents,
        columns: {
            id: s.stockEvents.id,
            observed_at: s.stockEvents.observedAt,
            server_type_code: s.stockEvents.serverTypeCode,
            location_code: s.stockEvents.locationCode,
            base_status: s.stockEvents.baseStatus,
            prev_status: s.stockEvents.prevStatus,
            previous_sold_out_at: s.stockEvents.previousSoldOutAt,
        },
    },
    availability_current: {
        table: s.availabilityCurrent,
        columns: {
            server_type_code: s.availabilityCurrent.serverTypeCode,
            location_code: s.availabilityCurrent.locationCode,
            observed_at: s.availabilityCurrent.observedAt,
            base_status: s.availabilityCurrent.baseStatus,
            display_status: s.availabilityCurrent.displayStatus,
        },
    },
    daily_supply_by_family: {
        table: s.dailySupplyByFamily,
        columns: {
            date_utc: s.dailySupplyByFamily.dateUtc,
            family: s.dailySupplyByFamily.family,
            available: s.dailySupplyByFamily.available,
            limited: s.dailySupplyByFamily.limited,
            sold_out: s.dailySupplyByFamily.soldOut,
        },
    },
    server_types: {
        table: s.serverTypes,
        columns: {
            code: s.serverTypes.code,
            family: s.serverTypes.family,
            cores: s.serverTypes.cores,
            memory_gb: s.serverTypes.memoryGb,
            disk_gb: s.serverTypes.diskGb,
            architecture: s.serverTypes.architecture,
        },
    },
    locations: {
        table: s.locations,
        columns: {
            code: s.locations.code,
            city: s.locations.city,
            country: s.locations.country,
            network_zone: s.locations.networkZone,
        },
    },
    poll_runs: {
        table: s.pollRuns,
        columns: {
            id: s.pollRuns.id,
            started_at: s.pollRuns.startedAt,
            finished_at: s.pollRuns.finishedAt,
            status: s.pollRuns.status,
            http_status: s.pollRuns.httpStatus,
        },
    },
};

export type WarehouseTable = keyof typeof WAREHOUSE_TABLES;

export const MAX_PAGE_SIZE = 1000;

export function isWarehouseTable(name: string): name is WarehouseTable {
    return Object.hasOwn(WAREHOUSE_TABLES, name);
}

/**
 * One keyset page ordered by rowid. Keyset, not offset, so rows deleted
 * mid-sync (stock_events retention) cannot shift later rows off a page.
 */
export async function exportPage(
    db: Db,
    name: WarehouseTable,
    after: number,
    limit: number,
): Promise<{ data: Record<string, unknown>[]; next_cursor: number | null }> {
    const { table, columns } = WAREHOUSE_TABLES[name];
    const rows = await db
        .select({ ...columns, _rowid: sql<number>`rowid` })
        .from(table)
        .where(sql`rowid > ${after}`)
        .orderBy(sql`rowid`)
        .limit(limit);
    const data = rows.map(({ _rowid, ...row }) => row);
    const next_cursor =
        rows.length === limit ? rows[rows.length - 1]._rowid : null;
    return { data, next_cursor };
}

const digest = (value: string) => createHash("sha256").update(value).digest();

/** Bearer check for WAREHOUSE_EXPORT_TOKEN. Fails closed when the token is unset. */
export function authorized(header: string | null) {
    const secret = process.env.WAREHOUSE_EXPORT_TOKEN;
    if (!secret || !header) return false;
    return timingSafeEqual(digest(header), digest(`Bearer ${secret}`));
}
