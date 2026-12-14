// One-off Turso (SQLite) -> Postgres copy. Delete with @libsql/client once Turso is gone.
import { getTableColumns, getTableName, sql } from "drizzle-orm";
import type { PgTable } from "drizzle-orm/pg-core";
import type { Db } from "./client";
import * as s from "./schema";

/** Parents before children, so foreign keys hold on every insert. */
export const COPY_ORDER: PgTable[] = [
    s.pollRuns,
    s.serverTypes,
    s.serverFamilies,
    s.locations,
    s.availabilityCurrent,
    s.dailyAvailabilityState,
    s.dailySupplyByFamily,
    s.stockEvents,
    s.marketingDispatchSends,
    s.user,
    s.session,
    s.account,
    s.verification,
    s.hetznerConnections,
    s.hostedSnipes,
    s.hostedSnipeEvents,
];

/** A SQLite row (keyed by SQL column name) as a Drizzle insert value for `table`. */
export function toPgRow(
    table: PgTable,
    row: Record<string, unknown>,
): Record<string, unknown> {
    const out: Record<string, unknown> = {};
    for (const [key, col] of Object.entries(getTableColumns(table))) {
        const v = row[col.name];
        if (v === null || v === undefined) {
            out[key] = null;
        } else if (col.columnType === "PgBoolean") {
            out[key] = Number(v) !== 0;
        } else if (col.columnType === "PgTimestamp") {
            out[key] = new Date(Number(v)); // Better Auth timestamp_ms columns
        } else if (col.columnType === "PgJsonb") {
            out[key] = typeof v === "string" ? JSON.parse(v) : v;
        } else if (typeof v === "bigint") {
            out[key] = Number(v);
        } else {
            out[key] = v;
        }
    }
    return out;
}

const BATCH = 500;

/**
 * Copies every table in one transaction. Refuses a non-empty target so a
 * second run cannot duplicate or half-merge data. Returns rows copied per table.
 */
export async function copyAll(
    target: Db,
    readAll: (tableName: string) => Promise<Record<string, unknown>[]>,
): Promise<Record<string, number>> {
    const copied: Record<string, number> = {};
    await target.transaction(async (tx) => {
        for (const table of COPY_ORDER) {
            const [{ n }] = await tx
                .select({ n: sql<number>`count(*)::int` })
                .from(table);
            if (n > 0) {
                throw new Error(
                    `target table ${getTableName(table)} is not empty`,
                );
            }
        }
        for (const table of COPY_ORDER) {
            const name = getTableName(table);
            const rows = (await readAll(name)).map((r) => toPgRow(table, r));
            for (let i = 0; i < rows.length; i += BATCH) {
                await tx.insert(table).values(rows.slice(i, i + BATCH));
            }
            copied[name] = rows.length;
        }
        // Explicit ids were inserted, so move the identity past them.
        await tx.execute(sql`select setval(
            pg_get_serial_sequence('hosted_snipe_events', 'id'),
            coalesce((select max(id) from hosted_snipe_events), 0) + 1,
            false)`);
    });
    return copied;
}

export async function countAll(target: Db): Promise<Record<string, number>> {
    const counts: Record<string, number> = {};
    for (const table of COPY_ORDER) {
        const [{ n }] = await target
            .select({ n: sql<number>`count(*)::int` })
            .from(table);
        counts[getTableName(table)] = n;
    }
    return counts;
}
