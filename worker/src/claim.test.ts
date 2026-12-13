import { afterEach, describe, expect, test } from "bun:test";
import { eq } from "drizzle-orm";
import { serverType } from "hcloud-snipe/testing";
import { hostedSnipeEvents, hostedSnipes } from "../../src/lib/db/schema";
import { manifestName } from "../../src/lib/snipes/config";
import { noticeEmail } from "./alerts";
import { setup } from "./test-helpers";
import { type SnipeNotice, tick } from "./tick";

let ctx: Awaited<ReturnType<typeof setup>>;
let notices: SnipeNotice[];
afterEach(() => ctx?.fake.stop());

async function start() {
    ctx = await setup();
    notices = [];
    ctx.deps.notify = async (n) => {
        notices.push(n);
    };
    ctx.fake.state.serverTypes = [
        serverType("cx23", { fsn1: false, nbg1: false }),
    ];
}
const row = async (id: string) =>
    (
        await ctx.db.select().from(hostedSnipes).where(eq(hostedSnipes.id, id))
    )[0];
const kinds = async (id: string) =>
    (
        await ctx.db
            .select()
            .from(hostedSnipeEvents)
            .where(eq(hostedSnipeEvents.snipeId, id))
    ).map((e) => e.kind);
const inStock = (locations: Record<string, boolean>) => {
    ctx.fake.state.serverTypes = [serverType("cx23", locations)];
};

describe("worker tick: Claims", () => {
    test("a Sighting leads to a Claim, a fulfilled snipe and emails", async () => {
        await start();
        const id = await ctx.snipe();
        await tick(ctx.deps);
        inStock({ fsn1: true, nbg1: false });
        const result = await tick(ctx.deps);
        expect(result.claims).toBe(1);
        expect(ctx.fake.state.created).toHaveLength(1);
        expect(ctx.fake.state.created[0]).toMatchObject({
            name: "web-1",
            server_type: "cx23",
            location: "fsn1",
            labels: { "hcloud-snipe/snipe": "web" },
        });
        expect((await row(id))?.status).toBe("fulfilled");
        expect(await kinds(id)).toEqual(["sighting", "claim", "fulfilled"]);
        expect(notices.map((n) => n.kind)).toEqual(["claim", "fulfilled"]);
        expect(notices[0]?.to).toBe("u1@example.com");
    });

    test("sends sealed cloud-init in the create body", async () => {
        await start();
        await ctx.snipe({
            server: {
                image: "ubuntu-24.04",
                user_data: "#cloud-config\nx: 1\n",
            },
        });
        inStock({ fsn1: true, nbg1: false });
        await tick(ctx.deps);
        expect(ctx.fake.state.created[0]?.user_data).toBe(
            "#cloud-config\nx: 1\n",
        );
    });

    test("never over-claims after a crash: servers already labelled count", async () => {
        await start();
        const id = await ctx.snipe({ count: 2 });
        // A previous worker created web-1, then crashed before recording it.
        ctx.fake.state.servers.push({
            id: 99,
            name: "web-1",
            labels: {
                "hcloud-snipe/manifest": manifestName(id),
                "hcloud-snipe/snipe": "web",
            },
            server_type: { name: "cx23" },
            location: { name: "fsn1" },
            public_net: { ipv4: null, ipv6: null },
        });
        inStock({ fsn1: true, nbg1: false });
        await tick(ctx.deps);
        expect(ctx.fake.state.created.map((b) => b.name)).toEqual(["web-2"]);
        expect((await row(id))?.status).toBe("fulfilled");
    });

    test("a transient create error retries next tick", async () => {
        await start();
        const id = await ctx.snipe();
        inStock({ fsn1: true, nbg1: false });
        ctx.fake.state.createErrors = [{ status: 503, code: "unavailable" }];
        await tick(ctx.deps);
        expect((await row(id))?.status).toBe("watching");
        await tick(ctx.deps);
        expect(ctx.fake.state.created).toHaveLength(1);
        expect((await row(id))?.status).toBe("fulfilled");
    });

    test("a lost race is recorded and the next tick tries again", async () => {
        await start();
        const id = await ctx.snipe();
        inStock({ fsn1: true, nbg1: false });
        ctx.fake.state.createErrors = [
            { status: 412, code: "resource_unavailable" },
        ];
        const first = await tick(ctx.deps);
        expect(first.lostRaces).toBe(1);
        expect((await row(id))?.status).toBe("watching");
        await tick(ctx.deps);
        expect(ctx.fake.state.created).toHaveLength(1);
        expect(await kinds(id)).toContain("lost_race");
    });

    test("a fatal create error pauses the snipe and emails the reason", async () => {
        await start();
        const id = await ctx.snipe();
        inStock({ fsn1: true, nbg1: false });
        ctx.fake.state.createErrors = [{ status: 403, code: "forbidden" }];
        const result = await tick(ctx.deps);
        expect(result.fatal).toBe(1);
        expect((await row(id))?.status).toBe("paused");
        expect(notices.map((n) => n.kind)).toEqual(["fatal"]);
    });

    test("a dry run never claims", async () => {
        await start();
        await ctx.snipe({ dryRun: true });
        inStock({ fsn1: true, nbg1: true });
        await tick(ctx.deps);
        expect(ctx.fake.state.created).toEqual([]);
    });
});

test("claim email names the server and its addresses", () => {
    const email = noticeEmail({
        kind: "claim",
        to: "a@b.c",
        userId: "u",
        snipeId: "s",
        snipeName: "web",
        candidate: "cx23@fsn1",
        server: "web-1",
        ipv4: "198.51.100.1",
        ipv6: null,
    });
    expect(email.subject).toBe("Created web-1 on cx23 @ FSN1");
    expect(email.details).toContainEqual({
        label: "IPv4",
        value: "198.51.100.1",
    });
});

describe("worker tick: state changes during a tick", () => {
    test("a snipe cancelled mid-tick is not claimed or overwritten", async () => {
        await start();
        const id = await ctx.snipe();
        await tick(ctx.deps);
        inStock({ fsn1: true, nbg1: false });
        const radar = ctx.deps.radar;
        ctx.deps.radar = {
            ...radar,
            serverTypes: async (types: string[]) => {
                await ctx.db
                    .update(hostedSnipes)
                    .set({ status: "cancelled" })
                    .where(eq(hostedSnipes.id, id));
                return radar.serverTypes(types);
            },
        } as typeof radar;
        await tick(ctx.deps);
        expect(ctx.fake.state.created).toEqual([]);
        expect((await row(id))?.status).toBe("cancelled");
    });
});

describe("worker tick: stock and invalid emails", () => {
    test("an invalid snipe emails its owner", async () => {
        await start();
        await ctx.snipe({
            server: { image: "ubuntu-24.04", ssh_keys: ["laptop"] },
        });
        await tick(ctx.deps);
        expect(notices.map((n) => n.kind)).toEqual(["invalid"]);
        expect(notices[0]?.detail).toBe("ssh key laptop not found");
    });

    test("a dry run emails each first Sighting once", async () => {
        await start();
        await ctx.snipe({ dryRun: true });
        await tick(ctx.deps);
        inStock({ fsn1: true, nbg1: false });
        await tick(ctx.deps);
        await tick(ctx.deps);
        expect(notices.map((n) => [n.kind, n.candidate])).toEqual([
            ["sighting", "cx23@fsn1"],
        ]);
        expect(noticeEmail(notices[0] as SnipeNotice).subject).toContain(
            "in stock",
        );
    });
});
