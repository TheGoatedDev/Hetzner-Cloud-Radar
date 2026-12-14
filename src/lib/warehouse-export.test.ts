import { eq } from "drizzle-orm";
import { afterEach, describe, expect, it } from "vitest";
import {
    availabilityCurrent,
    hetznerConnections,
    locations,
    serverTypes,
    user,
} from "./db/schema";
import { createTestDb, insertTestUser } from "./db/test-db";
import {
    authorized,
    decodeCursor,
    exportPage,
    isWarehouseTable,
} from "./warehouse-export";

describe("warehouse export", () => {
    it("pages by primary key cursor until the last page", async () => {
        const db = await createTestDb();
        for (const id of ["u1", "u2", "u3"]) await insertTestUser(db, id);

        const first = await exportPage(db, "user", null, 2);
        const second = await exportPage(
            db,
            "user",
            decodeCursor("user", first.next_cursor ?? ""),
            2,
        );

        expect(first.data.map((r) => r.id)).toEqual(["u1", "u2"]);
        expect(first.next_cursor).not.toBeNull();
        expect(second.data.map((r) => r.id)).toEqual(["u3"]);
        expect(second.next_cursor).toBeNull();
        expect(first.data[0]).not.toHaveProperty("_pk0");
    });

    it("does not skip rows deleted between pages", async () => {
        const db = await createTestDb();
        for (const id of ["u1", "u2", "u3"]) await insertTestUser(db, id);

        const first = await exportPage(db, "user", null, 2);
        await db.delete(user).where(eq(user.id, "u1"));
        const second = await exportPage(
            db,
            "user",
            decodeCursor("user", first.next_cursor ?? ""),
            2,
        );

        expect(second.data.map((r) => r.id)).toEqual(["u3"]);
    });

    it("never exports PII or sealed secrets", async () => {
        const db = await createTestDb();
        await insertTestUser(db, "u1");
        const now = new Date().toISOString();
        await db.insert(hetznerConnections).values({
            id: "c1",
            userId: "u1",
            name: "prod",
            sealedToken: "sealed",
            tokenHint: "WXYZ",
            createdAt: now,
            lastActiveAt: now,
        });

        const [exportedUser] = (await exportPage(db, "user", null, 10)).data;
        const [conn] = (await exportPage(db, "hetzner_connections", null, 10))
            .data;

        expect(exportedUser).not.toHaveProperty("email");
        expect(exportedUser).not.toHaveProperty("name");
        expect(conn).not.toHaveProperty("sealed_token");
        expect(conn).not.toHaveProperty("token_hint");
    });

    it("pages a composite primary key", async () => {
        const db = await createTestDb();
        await db.insert(serverTypes).values(
            ["cx22", "cx32"].map((code, i) => ({
                code,
                hetznerId: i,
                family: "cx",
                cores: 2,
                memoryGb: 4,
                diskGb: 40,
                architecture: "x86",
                raw: {},
            })),
        );
        await db.insert(locations).values(
            ["fsn1", "nbg1"].map((code) => ({
                code,
                apiName: code,
                city: code,
                country: "DE",
                networkZone: "eu-central",
                raw: {},
            })),
        );
        const cells = ["cx22", "cx32"].flatMap((serverTypeCode) =>
            ["fsn1", "nbg1"].map((locationCode) => ({
                serverTypeCode,
                locationCode,
                observedAt: "2026-01-01T00:00:00.000Z",
                baseStatus: "available" as const,
                displayStatus: "available" as const,
            })),
        );
        await db.insert(availabilityCurrent).values(cells);

        const seen: string[] = [];
        let after: unknown[] | null = null;
        for (;;) {
            const page = await exportPage(db, "availability_current", after, 3);
            seen.push(
                ...page.data.map(
                    (r) => `${r.server_type_code}/${r.location_code}`,
                ),
            );
            if (!page.next_cursor) break;
            after = decodeCursor("availability_current", page.next_cursor);
        }
        expect(seen).toEqual([
            "cx22/fsn1",
            "cx22/nbg1",
            "cx32/fsn1",
            "cx32/nbg1",
        ]);
    });

    it("rejects cursors that do not fit the table", () => {
        const two = Buffer.from(JSON.stringify(["a", "b"])).toString(
            "base64url",
        );
        expect(decodeCursor("user", two)).toBeNull();
        expect(decodeCursor("user", "not json")).toBeNull();
        expect(decodeCursor("availability_current", two)).toEqual(["a", "b"]);
    });

    it("only allows listed tables", () => {
        expect(isWarehouseTable("stock_events")).toBe(true);
        for (const name of ["session", "account", "verification", "toString"])
            expect(isWarehouseTable(name)).toBe(false);
    });
});

describe("warehouse export auth", () => {
    afterEach(() => {
        delete process.env.WAREHOUSE_EXPORT_TOKEN;
    });

    it("fails closed when no token is configured", () => {
        expect(authorized("Bearer ")).toBe(false);
        expect(authorized("Bearer undefined")).toBe(false);
    });

    it("accepts only the exact bearer token", () => {
        process.env.WAREHOUSE_EXPORT_TOKEN = "s3cret";
        expect(authorized("Bearer s3cret")).toBe(true);
        expect(authorized("Bearer wrong")).toBe(false);
        expect(authorized(null)).toBe(false);
    });
});
