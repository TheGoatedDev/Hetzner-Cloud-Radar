import { beforeEach, describe, expect, it } from "vitest";
import { hetznerConnections, hostedSnipes } from "../db/schema";
import { createTestDb, insertTestUser, type TestDb } from "../db/test-db";
import { b64 } from "../sealing/format";
import { toManifest } from "./config";
import { parseLabels, parseList, parseRef, worstCaseHourly } from "./form";
import { createSnipe } from "./snipes";

let db: TestDb;
beforeEach(async () => {
    db = await createTestDb();
    await insertTestUser(db, "u1");
    const pair = (await crypto.subtle.generateKey({ name: "X25519" }, true, [
        "deriveBits",
    ])) as CryptoKeyPair;
    process.env.SNIPE_SEALING_PUBLIC_KEY = b64.encode(
        await crypto.subtle.exportKey("raw", pair.publicKey),
    );
    await db.insert(hetznerConnections).values({
        id: "c1",
        userId: "u1",
        name: "lab",
        sealedToken: "sealed",
        tokenHint: "abcd",
        createdAt: "2026-12-13T00:00:00Z",
        lastActiveAt: "2026-12-13T00:00:00Z",
    });
});

const input = (overrides: Record<string, unknown> = {}) => ({
    connectionId: "c1",
    name: "web",
    count: 1,
    target: ["cx23@fsn1"],
    dryRun: false,
    confirmBilling: true,
    server: { image: "ubuntu-24.04" },
    ...overrides,
});

describe("createSnipe", () => {
    it("refuses a 2nd active snipe", async () => {
        expect((await createSnipe("u1", input(), db)).ok).toBe(true);
        expect(await createSnipe("u1", input(), db)).toEqual({
            ok: false,
            error: "You already have an active snipe. Cancel it first.",
        });
    });

    it("accepts numeric IDs for SSH keys, firewalls and networks", async () => {
        const result = await createSnipe(
            "u1",
            input({
                server: {
                    image: "ubuntu-24.04",
                    ssh_keys: [123, "laptop"],
                    firewalls: [7],
                    networks: [9],
                },
            }),
            db,
        );
        expect(result.ok).toBe(true);
    });

    it("refuses a count above 5", async () => {
        expect(await createSnipe("u1", input({ count: 6 }), db)).toEqual({
            ok: false,
            error: "At most 5 servers per snipe.",
        });
    });

    it("requires the billing confirmation unless it is a dry run", async () => {
        expect(
            (await createSnipe("u1", input({ confirmBilling: false }), db)).ok,
        ).toBe(false);
        expect(
            (
                await createSnipe(
                    "u1",
                    input({ confirmBilling: false, dryRun: true }),
                    db,
                )
            ).ok,
        ).toBe(true);
    });

    it("refuses someone else's connection", async () => {
        await insertTestUser(db, "u2");
        expect((await createSnipe("u2", input(), db)).ok).toBe(false);
    });

    it("rejects what hcloud-snipe's Manifest schema rejects", async () => {
        const bad = await createSnipe("u1", input({ name: "Web!" }), db);
        expect(bad.ok).toBe(false);
        const template = await createSnipe(
            "u1",
            input({ server: { image: "x", name: "web" } }),
            db,
        );
        expect(template).toEqual({
            ok: false,
            error: "server.name: name template must contain {n}",
        });
    });

    it("seals cloud-init and keeps it out of the stored config", async () => {
        const r = await createSnipe(
            "u1",
            input({
                server: {
                    image: "ubuntu-24.04",
                    user_data: "#cloud-config\npassword: x",
                },
            }),
            db,
        );
        if (!r.ok) throw new Error(r.error);
        const [row] = await db.select().from(hostedSnipes);
        expect(JSON.stringify(row?.config)).not.toContain("password");
        expect(row?.sealedUserData).toMatch(/^v1\./);
    });
});

describe("config parity", () => {
    it("builds the Manifest the CLI would parse", () => {
        const { manifest, snipe } = toManifest(
            "0f8c2c1e-aaaa-bbbb-cccc-111122223333",
            {
                name: "web",
                count: 2,
                target: ["cx23@fsn1"],
                server: { image: "ubuntu-24.04", ssh_keys: [1] },
            },
        );
        expect(manifest.name).toBe("radar-0f8c2c1eaaaabbbbcccc");
        expect(snipe.target).toEqual([{ type: "cx23", location: "fsn1" }]);
        expect(snipe.server.name).toBe("{snipe}-{n}");
    });
});

describe("form helpers", () => {
    it("parses lists, refs and labels", () => {
        expect(parseList("a, b\nc,,")).toEqual(["a", "b", "c"]);
        expect(parseRef("123")).toBe(123);
        expect(parseRef("laptop")).toBe("laptop");
        expect(parseLabels("env=prod\nteam = web")).toEqual({
            env: "prod",
            team: "web",
        });
        expect(parseLabels("oops")).toBe(
            'Label "oops" needs the form key=value.',
        );
    });

    it("prices the worst case", () => {
        expect(
            worstCaseHourly(
                { "cx23@fsn1": 0.01, "cx33@fsn1": 0.02 },
                ["cx23@fsn1", "cx33@fsn1"],
                3,
            ),
        ).toBeCloseTo(0.06);
        expect(worstCaseHourly({}, ["cx23@fsn1"], 1)).toBeNull();
        // An unpriced target could be the priciest, so the worst case is unknown.
        expect(
            worstCaseHourly(
                { "cx23@fsn1": 0.01 },
                ["cx23@fsn1", "cx99@fsn1"],
                1,
            ),
        ).toBeNull();
    });
});

describe("listEvents", () => {
    it("lists events from the same instant newest first", async () => {
        const { hostedSnipeEvents } = await import("../db/schema");
        const { listEvents } = await import("./snipes");
        const r = await createSnipe("u1", input(), db);
        if (!r.ok) throw new Error(r.error);
        const at = "2026-12-13T17:23:57.000Z";
        for (const kind of ["sighting", "claim", "fulfilled"] as const) {
            await db
                .insert(hostedSnipeEvents)
                .values({ snipeId: r.id, kind, at });
        }
        expect((await listEvents([r.id], db)).map((e) => e.kind)).toEqual([
            "fulfilled",
            "claim",
            "sighting",
        ]);
    });
});

describe("active snipe cap", () => {
    it("holds under concurrent creates", async () => {
        const results = await Promise.all(
            Array.from({ length: 5 }, () => createSnipe("u1", input(), db)),
        );
        expect(results.filter((r) => r.ok)).toHaveLength(1);
    });

    it("refuses to retry an invalid snipe when every slot is taken", async () => {
        const { updateSnipe } = await import("./snipes");
        const { eq } = await import("drizzle-orm");
        const bad = await createSnipe("u1", input(), db);
        if (!bad.ok) throw new Error(bad.error);
        await db
            .update(hostedSnipes)
            .set({ status: "invalid" })
            .where(eq(hostedSnipes.id, bad.id));
        expect((await createSnipe("u1", input(), db)).ok).toBe(true);
        expect(
            await updateSnipe("u1", bad.id, { action: "resume" }, db),
        ).toEqual({
            ok: false,
            status: 409,
            error: "You already have an active snipe. Cancel it first.",
        });
    });
});

describe("listEvents per snipe", () => {
    it("keeps recent events for every snipe, however busy another is", async () => {
        const { hostedSnipeEvents } = await import("../db/schema");
        const { listEvents } = await import("./snipes");
        const { eq } = await import("drizzle-orm");
        const quiet = await createSnipe("u1", input(), db);
        if (!quiet.ok) throw new Error("create failed");
        // Free the only slot so the second snipe can be created.
        await db
            .update(hostedSnipes)
            .set({ status: "cancelled" })
            .where(eq(hostedSnipes.id, quiet.id));
        const busy = await createSnipe("u1", input(), db);
        if (!quiet.ok || !busy.ok) throw new Error("create failed");
        await db.insert(hostedSnipeEvents).values({
            snipeId: quiet.id,
            kind: "sighting",
            at: "2026-12-01T00:00:00.000Z",
        });
        await db.insert(hostedSnipeEvents).values(
            Array.from({ length: 210 }, (_, i) => ({
                snipeId: busy.id,
                kind: "sighting" as const,
                at: new Date(Date.UTC(2026, 11, 13, 0, 0, i)).toISOString(),
            })),
        );
        const events = await listEvents([quiet.id, busy.id], db);
        expect(events.filter((e) => e.snipeId === quiet.id)).toHaveLength(1);
        expect(events.filter((e) => e.snipeId === busy.id)).toHaveLength(8);
    });
});
