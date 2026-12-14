import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import * as s from "./schema";
import { createTestDb } from "./test-db";
import { copyAll, countAll, toPgRow } from "./turso-copy";

const T = 1_765_000_000_000;

// Rows as libsql returns them from the old SQLite schema.
const SOURCE: Record<string, Record<string, unknown>[]> = {
    user: [
        {
            id: "u1",
            name: "Ann",
            email: "a@example.com",
            email_verified: 1,
            image: null,
            created_at: T,
            updated_at: T,
        },
    ],
    session: [
        {
            id: "s1",
            expires_at: T + 1000,
            token: "tok",
            created_at: T,
            updated_at: T,
            ip_address: null,
            user_agent: null,
            user_id: "u1",
        },
    ],
    hetzner_connections: [
        {
            id: "c1",
            user_id: "u1",
            name: "prod",
            sealed_token: "sealed",
            token_hint: "WXYZ",
            created_at: "2026-01-01T00:00:00.000Z",
            last_active_at: "2026-01-01T00:00:00.000Z",
            purged_at: null,
        },
    ],
    hosted_snipes: [
        {
            id: "h1",
            user_id: "u1",
            connection_id: "c1",
            name: "snipe",
            count: 1,
            config: '{"target":{"types":["cx22"]}}',
            sealed_user_data: null,
            dry_run: 0,
            status: "watching",
            status_reason: null,
            created_at: "2026-01-01T00:00:00.000Z",
            updated_at: "2026-01-01T00:00:00.000Z",
        },
    ],
    hosted_snipe_events: [7, 9].map((id) => ({
        id,
        snipe_id: "h1",
        kind: "sighting",
        candidate: null,
        server_name: null,
        server_id: null,
        detail: null,
        at: "2026-01-01T00:00:00.000Z",
    })),
    marketing_dispatch_sends: [
        {
            dispatch_id: "d1",
            event_state: "ongoing-out",
            scope: "all",
            status: "sent",
            recipient_count: 2,
            resend_email_ids: '["e1","e2"]',
            sent_at: null,
            error_message: null,
            created_at: "2026-01-01T00:00:00.000Z",
            updated_at: "2026-01-01T00:00:00.000Z",
        },
    ],
};

const readAll = async (name: string) => SOURCE[name] ?? [];

describe("turso copy", () => {
    it("converts SQLite values to Postgres types", () => {
        const row = toPgRow(s.user, SOURCE.user[0]);
        expect(row).toEqual({
            id: "u1",
            name: "Ann",
            email: "a@example.com",
            emailVerified: true,
            image: null,
            createdAt: new Date(T),
            updatedAt: new Date(T),
        });
        expect(toPgRow(s.hostedSnipes, SOURCE.hosted_snipes[0])).toMatchObject({
            dryRun: false,
            config: { target: { types: ["cx22"] } },
        });
    });

    it("copies every row and keeps ids and the identity sequence right", async () => {
        const db = await createTestDb();
        const copied = await copyAll(db, readAll);

        expect(copied).toMatchObject({ user: 1, hosted_snipe_events: 2 });
        expect(await countAll(db)).toEqual(copied);
        const [dispatch] = await db.select().from(s.marketingDispatchSends);
        expect(dispatch.resendEmailIds).toEqual(["e1", "e2"]);
        const [next] = await db
            .insert(s.hostedSnipeEvents)
            .values({ snipeId: "h1", kind: "claim", at: "2026-01-02" })
            .returning({ id: s.hostedSnipeEvents.id });
        expect(next.id).toBe(10);
        const [u] = await db.select().from(s.user).where(eq(s.user.id, "u1"));
        expect(u.createdAt.getTime()).toBe(T);
    });

    it("refuses a target that already has data", async () => {
        const db = await createTestDb();
        await copyAll(db, readAll);
        await expect(copyAll(db, readAll)).rejects.toThrow(/not empty/);
    });
});
