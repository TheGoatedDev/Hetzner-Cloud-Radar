import { eq } from "drizzle-orm";
import { afterEach, describe, expect, it } from "vitest";
import { hetznerConnections, user } from "./db/schema";
import { createTestDb, insertTestUser } from "./db/test-db";
import { authorized, exportPage, isWarehouseTable } from "./warehouse-export";

describe("warehouse export", () => {
    it("pages by rowid cursor until the last page", async () => {
        const db = await createTestDb();
        for (const id of ["u1", "u2", "u3"]) await insertTestUser(db, id);

        const first = await exportPage(db, "user", 0, 2);
        const second = await exportPage(db, "user", first.next_cursor ?? -1, 2);

        expect(first.data.map((r) => r.id)).toEqual(["u1", "u2"]);
        expect(first.next_cursor).not.toBeNull();
        expect(second.data.map((r) => r.id)).toEqual(["u3"]);
        expect(second.next_cursor).toBeNull();
        expect(first.data[0]).not.toHaveProperty("_rowid");
    });

    it("does not skip rows deleted between pages", async () => {
        const db = await createTestDb();
        for (const id of ["u1", "u2", "u3"]) await insertTestUser(db, id);

        const first = await exportPage(db, "user", 0, 2);
        await db.delete(user).where(eq(user.id, "u1"));
        const second = await exportPage(db, "user", first.next_cursor ?? -1, 2);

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

        const [exportedUser] = (await exportPage(db, "user", 0, 10)).data;
        const [conn] = (await exportPage(db, "hetzner_connections", 0, 10))
            .data;

        expect(exportedUser).not.toHaveProperty("email");
        expect(exportedUser).not.toHaveProperty("name");
        expect(conn).not.toHaveProperty("sealed_token");
        expect(conn).not.toHaveProperty("token_hint");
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
