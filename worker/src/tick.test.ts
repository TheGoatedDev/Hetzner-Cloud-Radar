import { afterEach, describe, expect, test } from "bun:test";
import { eq } from "drizzle-orm";
import { serverType } from "hcloud-snipe/testing";
import {
    hetznerConnections,
    hostedSnipeEvents,
    hostedSnipes,
} from "../../src/lib/db/schema";
import { setup } from "./test-helpers";
import { tick } from "./tick";

let ctx: Awaited<ReturnType<typeof setup>>;
afterEach(() => ctx?.fake.stop());

const status = async (id: string) =>
    (
        await ctx.db.select().from(hostedSnipes).where(eq(hostedSnipes.id, id))
    )[0];
const events = (id: string) =>
    ctx.db
        .select()
        .from(hostedSnipeEvents)
        .where(eq(hostedSnipeEvents.snipeId, id));

describe("worker tick: checking and Sightings", () => {
    test("a valid snipe moves from checking to watching", async () => {
        ctx = await setup();
        ctx.fake.state.serverTypes = [
            serverType("cx23", { fsn1: false, nbg1: false }),
        ];
        const id = await ctx.snipe({ dryRun: true });
        expect((await status(id))?.status).toBe("checking");
        const result = await tick(ctx.deps);
        expect(result.checked).toBe(1);
        expect((await status(id))?.status).toBe("watching");
    });

    test("a missing SSH key marks the snipe invalid with the reason", async () => {
        ctx = await setup();
        ctx.fake.state.serverTypes = [
            serverType("cx23", { fsn1: false, nbg1: false }),
        ];
        const id = await ctx.snipe({
            dryRun: true,
            server: { image: "ubuntu-24.04", ssh_keys: ["laptop"] },
        });
        await tick(ctx.deps);
        const row = await status(id);
        expect(row?.status).toBe("invalid");
        expect(row?.statusReason).toBe("ssh key laptop not found");
        expect((await events(id)).map((e) => e.kind)).toEqual(["invalid"]);
    });

    test("a dry run records each Sighting once and creates nothing", async () => {
        ctx = await setup();
        ctx.fake.state.serverTypes = [
            serverType("cx23", { fsn1: false, nbg1: false }),
        ];
        const id = await ctx.snipe({ dryRun: true });
        await tick(ctx.deps);
        ctx.fake.state.serverTypes = [
            serverType("cx23", { fsn1: true, nbg1: false }),
        ];
        await tick(ctx.deps);
        await tick(ctx.deps);
        const sightings = (await events(id)).filter(
            (e) => e.kind === "sighting",
        );
        expect(sightings.map((e) => e.candidate)).toEqual(["cx23@fsn1"]);
        expect(ctx.fake.state.created).toEqual([]);
    });

    test("does not re-validate a watching snipe every tick", async () => {
        ctx = await setup();
        ctx.fake.state.serverTypes = [
            serverType("cx23", { fsn1: false, nbg1: false }),
        ];
        await ctx.snipe({ dryRun: true });
        await tick(ctx.deps);
        const second = await tick(ctx.deps);
        expect(second.checked).toBe(0);
    });

    test("a purged connection pauses its snipes", async () => {
        ctx = await setup();
        ctx.fake.state.serverTypes = [
            serverType("cx23", { fsn1: false, nbg1: false }),
        ];
        const id = await ctx.snipe({ dryRun: true });
        const { hetznerConnections } = await import("../../src/lib/db/schema");
        await ctx.db
            .update(hetznerConnections)
            .set({ sealedToken: null, purgedAt: "x" });
        await tick(ctx.deps);
        expect((await status(id))?.status).toBe("paused");
    });
});

describe("worker tick: connection heartbeat", () => {
    test("an invalid snipe still marks its connection active", async () => {
        ctx = await setup();
        ctx.fake.state.serverTypes = [
            serverType("cx23", { fsn1: false, nbg1: false }),
        ];
        await ctx.snipe({
            dryRun: true,
            server: { image: "ubuntu-24.04", ssh_keys: ["laptop"] },
        });
        const later = new Date("2026-12-20T10:00:00.000Z");
        await tick({ ...ctx.deps, now: () => later });
        const [connection] = await ctx.db.select().from(hetznerConnections);
        expect(connection?.lastActiveAt).toBe(later.toISOString());
    });
});
