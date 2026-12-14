// Test only: a database with one user, connection and snipe, plus sealing keys.

import "./bun-serve-shim";

import { createHcloud } from "hcloud-snipe";
import { startFakeHcloud } from "hcloud-snipe/testing";
import { hetznerConnections } from "../../src/lib/db/schema";
import { createTestDb, insertTestUser } from "../../src/lib/db/test-db";
import { tokenContext } from "../../src/lib/sealing/contexts";
import { b64 } from "../../src/lib/sealing/format";
import { seal } from "../../src/lib/sealing/seal";
import { createSnipe } from "../../src/lib/snipes/snipes";
import { importSealingKeys } from "./open";
import { newWorkerState, type TickDeps } from "./tick";

export async function setup() {
    const pair = (await crypto.subtle.generateKey({ name: "X25519" }, true, [
        "deriveBits",
    ])) as CryptoKeyPair;
    const pub = b64.encode(
        await crypto.subtle.exportKey("raw", pair.publicKey),
    );
    process.env.SNIPE_SEALING_PUBLIC_KEY = pub;
    const keys = await importSealingKeys(
        b64.encode(await crypto.subtle.exportKey("pkcs8", pair.privateKey)),
        pub,
    );
    const fake = startFakeHcloud();
    const db = await createTestDb();
    await insertTestUser(db, "u1");
    const connectionId = "c1";
    const now = new Date("2026-12-13T10:00:00Z").toISOString();
    await db.insert(hetznerConnections).values({
        id: connectionId,
        userId: "u1",
        name: "lab",
        sealedToken: await seal(fake.token, tokenContext(connectionId)),
        tokenHint: "oken",
        createdAt: now,
        lastActiveAt: now,
    });
    const hcloudFor = (token: string) =>
        createHcloud({ token, baseUrl: fake.baseUrl });
    const deps: TickDeps = {
        db,
        keys,
        radar: hcloudFor(fake.token),
        hcloudFor,
        state: newWorkerState(),
        log: () => {},
    };
    const snipe = async (overrides: Record<string, unknown> = {}) => {
        const result = await createSnipe(
            "u1",
            {
                connectionId,
                name: "web",
                count: 1,
                target: ["cx23@fsn1", "cx23@nbg1"],
                dryRun: false,
                confirmBilling: true,
                server: { image: "ubuntu-24.04" },
                ...overrides,
            },
            db,
        );
        if (!result.ok) throw new Error(result.error);
        return result.id;
    };
    return { fake, db, deps, snipe, connectionId };
}
