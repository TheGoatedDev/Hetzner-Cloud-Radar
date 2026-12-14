// Moves rows past their warm window to object storage: one gzipped CSV per table per UTC day.
// A day's rows are deleted only after its file is uploaded and recorded in data_archives.
import { gzipSync } from "node:zlib";
import { and, asc, eq, getTableColumns, gte, lt, sql } from "drizzle-orm";
import type { PgColumn, PgTable } from "drizzle-orm/pg-core";
import { HISTORY_WINDOW_DAYS } from "../availability/history";
import type { Db } from "../db/client";
import {
    dailyAvailabilityState,
    dailySupplyByFamily,
    dataArchives,
    pollRuns,
    stockEvents,
} from "../db/schema";

const DAY_MS = 86_400_000;
const EVENT_RETENTION_DAYS = 60;

type ArchiveSpec = { table: PgTable; at: PgColumn; warmDays: number };

// `at` holds an ISO timestamp or a YYYY-MM-DD date; its first 10 characters are the UTC day.
export const ARCHIVE_TABLES = {
    poll_runs: {
        table: pollRuns,
        at: pollRuns.startedAt,
        warmDays: HISTORY_WINDOW_DAYS,
    },
    stock_events: {
        table: stockEvents,
        at: stockEvents.observedAt,
        warmDays: EVENT_RETENTION_DAYS,
    },
    daily_availability_state: {
        table: dailyAvailabilityState,
        at: dailyAvailabilityState.dateUtc,
        warmDays: EVENT_RETENTION_DAYS,
    },
    daily_supply_by_family: {
        table: dailySupplyByFamily,
        at: dailySupplyByFamily.dateUtc,
        warmDays: EVENT_RETENTION_DAYS,
    },
} satisfies Record<string, ArchiveSpec>;

export type ArchiveTable = keyof typeof ARCHIVE_TABLES;

export const isArchiveTable = (name: string): name is ArchiveTable =>
    Object.hasOwn(ARCHIVE_TABLES, name);

export type ArchiveStore = {
    put(key: string, body: Uint8Array): Promise<void>;
};

const nextDay = (day: string) =>
    new Date(Date.parse(`${day}T00:00:00Z`) + DAY_MS)
        .toISOString()
        .slice(0, 10);

function csvCell(value: unknown): string {
    if (value === null || value === undefined) return "";
    const text =
        typeof value === "object" ? JSON.stringify(value) : String(value);
    return /[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

export function toCsv(table: PgTable, rows: Record<string, unknown>[]) {
    const columns = Object.entries(getTableColumns(table));
    const lines = [columns.map(([, col]) => col.name).join(",")];
    for (const row of rows) {
        lines.push(columns.map(([key]) => csvCell(row[key])).join(","));
    }
    return `${lines.join("\n")}\n`;
}

export async function archiveExpired(
    db: Db,
    store: ArchiveStore,
    now = new Date(),
    maxDaysPerTable = 3,
) {
    const archived: { table: ArchiveTable; day: string; rows: number }[] = [];
    for (const [name, spec] of Object.entries(ARCHIVE_TABLES) as [
        ArchiveTable,
        ArchiveSpec,
    ][]) {
        const cutoffDay = new Date(now.getTime() - spec.warmDays * DAY_MS)
            .toISOString()
            .slice(0, 10);
        const dayExpr = sql<string>`left(${spec.at}, 10)`;
        const days = await db
            .selectDistinct({ day: dayExpr })
            .from(spec.table)
            .where(lt(spec.at, cutoffDay))
            .orderBy(dayExpr)
            .limit(maxDaysPerTable);

        for (const { day } of days) {
            const inDay = and(gte(spec.at, day), lt(spec.at, nextDay(day)));
            const [done] = await db
                .select({ day: dataArchives.dateUtc })
                .from(dataArchives)
                .where(
                    and(
                        eq(dataArchives.tableName, name),
                        eq(dataArchives.dateUtc, day),
                    ),
                );
            if (!done) {
                const rows = await db
                    .select()
                    .from(spec.table)
                    .where(inDay)
                    .orderBy(asc(spec.at));
                const body = gzipSync(toCsv(spec.table, rows));
                const objectKey = `${name}/${day}.csv.gz`;
                await store.put(objectKey, body);
                await db
                    .insert(dataArchives)
                    .values({
                        tableName: name,
                        dateUtc: day,
                        objectKey,
                        rowCount: rows.length,
                        bytes: body.byteLength,
                        createdAt: now.toISOString(),
                    })
                    .onConflictDoNothing();
                archived.push({ table: name, day, rows: rows.length });
            }
            await db.delete(spec.table).where(inDay);
        }
    }
    return { archived };
}
