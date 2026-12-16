import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, it } from "vitest";
import { importSealingKeys, open } from "../../../worker/src/open";
import { deleteUserData } from "../auth/delete-user-data";
import { hetznerConnections } from "../db/schema";
import { createTestDb, insertTestUser, type TestDb } from "../db/test-db";
import { getFeedback, saveFeedback } from "../feedback/store";
import { tokenContext } from "../sealing/contexts";
import { b64 } from "../sealing/format";
import {
    addConnection,
    connectionInput,
    deleteConnection,
} from "./connections";

const TOKEN = `${"a".repeat(60)}WXYZ`;
let db: TestDb;
let keys: Awaited<ReturnType<typeof importSealingKeys>>;

beforeEach(async () => {
    db = await createTestDb();
    await insertTestUser(db, "u1");
    await insertTestUser(db, "u2");
    const pair = (await crypto.subtle.generateKey({ name: "X25519" }, true, [
        "deriveBits",
    ])) as CryptoKeyPair;
    const pub = b64.encode(
        await crypto.subtle.exportKey("raw", pair.publicKey),
    );
    process.env.SNIPE_SEALING_PUBLIC_KEY = pub;
    keys = await importSealingKeys(
        b64.encode(await crypto.subtle.exportKey("pkcs8", pair.privateKey)),
        pub,
    );
});

const ok = async () => null;

describe("Hetzner connections", () => {
    it("stores only a sealed token and its last 4 characters", async () => {
        const result = await addConnection(
            "u1",
            { name: "lab", token: TOKEN },
            { db, check: ok },
        );
        if (!result.ok) throw new Error(result.error);
        const [row] = await db.select().from(hetznerConnections);
        expect(row?.tokenHint).toBe("WXYZ");
        expect(row?.sealedToken).not.toContain(TOKEN);
        expect(
            await open(
                row?.sealedToken as string,
                tokenContext(result.id),
                keys,
            ),
        ).toBe(TOKEN);
    });

    it("rejects a token Hetzner refuses, storing nothing", async () => {
        const result = await addConnection(
            "u1",
            { name: "lab", token: TOKEN },
            { db, check: async () => "Hetzner rejected this token." },
        );
        expect(result).toEqual({
            ok: false,
            error: "Hetzner rejected this token.",
        });
        expect(await db.select().from(hetznerConnections)).toEqual([]);
    });

    it("rejects input that is not a token", () => {
        expect(
            connectionInput.safeParse({ name: "lab", token: "hcloud token" })
                .success,
        ).toBe(false);
    });

    it("deletes only the owner's connection", async () => {
        const r = await addConnection(
            "u1",
            { name: "lab", token: TOKEN },
            { db, check: ok },
        );
        if (!r.ok) throw new Error();
        expect(await deleteConnection("u2", r.id, db)).toBe(false);
        expect(await deleteConnection("u1", r.id, db)).toBe(true);
    });

    it("account deletion removes the user's connections only", async () => {
        await addConnection(
            "u1",
            { name: "a", token: TOKEN },
            { db, check: ok },
        );
        await addConnection(
            "u2",
            { name: "b", token: TOKEN },
            { db, check: ok },
        );
        await deleteUserData("u1", db);
        const left = await db.select().from(hetznerConnections);
        expect(left.map((c) => c.userId)).toEqual(["u2"]);
        expect(
            await db
                .select()
                .from(hetznerConnections)
                .where(eq(hetznerConnections.userId, "u1")),
        ).toEqual([]);
    });

    it("account deletion removes the user's feedback only", async () => {
        await saveFeedback(db, "u1@example.com", { rating: 5, public: false });
        await saveFeedback(db, "u2@example.com", { rating: 3, public: false });
        await deleteUserData("u1", db);
        expect(await getFeedback(db, "u1@example.com")).toBeNull();
        expect(await getFeedback(db, "u2@example.com")).not.toBeNull();
    });
});
