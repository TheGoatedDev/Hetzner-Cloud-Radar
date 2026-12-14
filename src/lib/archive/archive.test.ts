import { gunzipSync } from "node:zlib";
import { beforeEach, describe, expect, it } from "vitest";
import {
    dailySupplyByFamily,
    dataArchives,
    pollRuns,
    stockEvents,
} from "../db/schema";
import { createTestDb, type TestDb } from "../db/test-db";
import { type ArchiveStore, archiveExpired } from "./archive";

const NOW = new Date("2026-12-14T12:00:00Z");
let db: TestDb;
let puts: Map<string, string>;
const store: ArchiveStore = {
    async put(key, body) {
        puts.set(key, gunzipSync(body).toString());
    },
};

const event = (id: string, observedAt: string) => ({
    id,
    observedAt,
    serverTypeCode: "cx22",
    locationCode: "NBG1",
    baseStatus: "sold-out" as const,
    prevStatus: "available" as const,
});

beforeEach(async () => {
    db = await createTestDb();
    puts = new Map();
    await db.insert(stockEvents).values([
        event("a", "2026-10-14T23:59:00.000Z"),
        event("b", "2026-10-14T01:00:00.000Z"),
        event("c", "2026-10-15T00:00:00.000Z"), // cutoff day: stays warm
        event("d", "2026-12-14T11:00:00.000Z"),
    ]);
    await db.insert(pollRuns).values([
        {
            id: "old",
            startedAt: "2026-12-12T10:00:00.000Z",
            status: "failed",
            errorMessage: 'bad "quote", comma',
        },
        { id: "new", startedAt: "2026-12-14T11:00:00.000Z", status: "success" },
    ]);
    await db.insert(dailySupplyByFamily).values([
        { dateUtc: "2026-10-13", family: "cx", available: 1 },
        { dateUtc: "2026-10-15", family: "cx", available: 2 },
    ]);
});

describe("archiveExpired", () => {
    it("uploads each expired day as CSV, records it, then deletes only those rows", async () => {
        const { archived } = await archiveExpired(db, store, NOW);

        expect(archived).toEqual([
            { table: "poll_runs", day: "2026-12-12", rows: 1 },
            { table: "stock_events", day: "2026-10-14", rows: 2 },
            { table: "daily_supply_by_family", day: "2026-10-13", rows: 1 },
        ]);
        expect(puts.get("stock_events/2026-10-14.csv.gz")).toBe(
            "id,observed_at,server_type_code,location_code,base_status,prev_status,previous_sold_out_at\n" +
                "b,2026-10-14T01:00:00.000Z,cx22,NBG1,sold-out,available,\n" +
                "a,2026-10-14T23:59:00.000Z,cx22,NBG1,sold-out,available,\n",
        );
        expect(puts.get("poll_runs/2026-12-12.csv.gz")).toContain(
            'old,2026-12-12T10:00:00.000Z,,failed,,"bad ""quote"", comma"\n',
        );

        const left = await db.select({ id: stockEvents.id }).from(stockEvents);
        expect(left.map((r) => r.id).sort()).toEqual(["c", "d"]);
        expect((await db.select().from(pollRuns)).map((r) => r.id)).toEqual([
            "new",
        ]);
        expect(await db.select().from(dataArchives)).toHaveLength(3);
    });

    it("keeps rows when the upload fails", async () => {
        const failing: ArchiveStore = {
            put: () => Promise.reject(new Error("503")),
        };
        await expect(archiveExpired(db, failing, NOW)).rejects.toThrow("503");
        expect(await db.select().from(pollRuns)).toHaveLength(2);
        expect(await db.select().from(dataArchives)).toHaveLength(0);
    });

    it("does nothing on a second run", async () => {
        await archiveExpired(db, store, NOW);
        puts.clear();
        expect((await archiveExpired(db, store, NOW)).archived).toEqual([]);
        expect(puts.size).toBe(0);
    });
});
