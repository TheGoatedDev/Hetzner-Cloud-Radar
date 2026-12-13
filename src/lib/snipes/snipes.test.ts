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
    it("refuses a 4th active snipe", async () => {
        for (let i = 0; i < 3; i++)
            expect((await createSnipe("u1", input(), db)).ok).toBe(true);
        expect(await createSnipe("u1", input(), db)).toEqual({
            ok: false,
            error: "You already have 3 active snipes. Cancel one first.",
        });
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
