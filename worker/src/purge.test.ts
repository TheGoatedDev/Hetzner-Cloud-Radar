import { afterEach, describe, expect, test } from "bun:test";
import { eq } from "drizzle-orm";
import { reconnect } from "../../src/lib/connections/connections";
import { hetznerConnections, hostedSnipes } from "../../src/lib/db/schema";
import { updateSnipe } from "../../src/lib/snipes/snipes";
import { purgeIdleConnections } from "./purge";
import { setup } from "./test-helpers";

let ctx: Awaited<ReturnType<typeof setup>>;
afterEach(() => ctx?.fake.stop());

const lastActive = "2026-12-13T10:00:00.000Z";
const days = (n: number) => new Date(Date.parse(lastActive) + n * 86_400_000);
const connection = async () =>
    (await ctx.db.select().from(hetznerConnections))[0];

describe("idle token purge", () => {
    test("purges after 7 idle days, not after 6", async () => {
        ctx = await setup();
        expect(await purgeIdleConnections(ctx.db, days(6))).toEqual([]);
        const purged = await purgeIdleConnections(ctx.db, days(7.01));
        expect(purged).toEqual([
            { id: ctx.connectionId, name: "lab", email: "u1@example.com" },
        ]);
        expect((await connection())?.sealedToken).toBeNull();
        expect((await connection())?.purgedAt).not.toBeNull();
    });

    test("keeps a connection with a watching snipe", async () => {
        ctx = await setup();
        const id = await ctx.snipe({ dryRun: true });
        await ctx.db
            .update(hostedSnipes)
            .set({ status: "watching" })
            .where(eq(hostedSnipes.id, id));
        expect(await purgeIdleConnections(ctx.db, days(30))).toEqual([]);
    });

    test("reconnecting reseals the token and re-checks paused snipes", async () => {
        ctx = await setup();
        const id = await ctx.snipe({ dryRun: true });
        await purgeIdleConnections(ctx.db, days(8));
        await ctx.db
            .update(hostedSnipes)
            .set({ status: "paused" })
            .where(eq(hostedSnipes.id, id));
        const result = await reconnect(
            "u1",
            ctx.connectionId,
            `${"b".repeat(60)}NEW4`,
            {
                db: ctx.db,
                check: async () => null,
            },
        );
        expect(result).toEqual({ ok: true });
        expect((await connection())?.purgedAt).toBeNull();
        expect((await connection())?.tokenHint).toBe("NEW4");
        const [row] = await ctx.db.select().from(hostedSnipes);
        expect(row?.status).toBe("checking");
    });

    test("replacing a token re-checks watching snipes", async () => {
        ctx = await setup();
        const id = await ctx.snipe({ dryRun: true });
        await ctx.db
            .update(hostedSnipes)
            .set({ status: "watching", updatedAt: lastActive })
            .where(eq(hostedSnipes.id, id));
        await reconnect("u1", ctx.connectionId, `${"c".repeat(60)}NEW5`, {
            db: ctx.db,
            check: async () => null,
        });
        const [row] = await ctx.db.select().from(hostedSnipes);
        expect(row?.status).toBe("checking");
        expect(row?.updatedAt).not.toBe(lastActive);
    });
});

describe("snipe actions", () => {
    test("cancel stops further Claims", async () => {
        ctx = await setup();
        const id = await ctx.snipe();
        expect(
            await updateSnipe("u1", id, { action: "cancel" }, ctx.db),
        ).toEqual({ ok: true });
        const { serverType } = await import("hcloud-snipe/testing");
        ctx.fake.state.serverTypes = [
            serverType("cx23", { fsn1: true, nbg1: true }),
        ];
        const { tick } = await import("./tick");
        await tick(ctx.deps);
        expect(ctx.fake.state.created).toEqual([]);
    });

    test("going live from a dry run needs the billing confirmation", async () => {
        ctx = await setup();
        const id = await ctx.snipe({ dryRun: true });
        expect(
            (
                await updateSnipe(
                    "u1",
                    id,
                    { action: "dry-run", dryRun: false },
                    ctx.db,
                )
            ).ok,
        ).toBe(false);
        expect(
            await updateSnipe(
                "u1",
                id,
                { action: "dry-run", dryRun: false, confirmBilling: true },
                ctx.db,
            ),
        ).toEqual({ ok: true });
    });

    test("another user cannot touch the snipe", async () => {
        ctx = await setup();
        const id = await ctx.snipe();
        expect(
            await updateSnipe("u2", id, { action: "cancel" }, ctx.db),
        ).toMatchObject({ ok: false, status: 404 });
    });
});
