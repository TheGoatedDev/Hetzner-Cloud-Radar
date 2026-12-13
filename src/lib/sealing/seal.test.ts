import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { importSealingKeys, open } from "../../../worker/src/open";
import { b64 } from "./format";
import { seal } from "./seal";

async function keyPair() {
    const pair = (await crypto.subtle.generateKey({ name: "X25519" }, true, [
        "deriveBits",
    ])) as CryptoKeyPair;
    const pub = b64.encode(
        await crypto.subtle.exportKey("raw", pair.publicKey),
    );
    const priv = b64.encode(
        await crypto.subtle.exportKey("pkcs8", pair.privateKey),
    );
    return { pub, keys: await importSealingKeys(priv, pub) };
}

describe("sealed box", () => {
    it("round-trips with the matching private key", async () => {
        const { pub, keys } = await keyPair();
        const sealed = await seal(
            "secret-token",
            "hetzner-token:c1",
            b64.decode(pub),
        );
        expect(sealed).not.toContain("secret-token");
        expect(await open(sealed, "hetzner-token:c1", keys)).toBe(
            "secret-token",
        );
    });

    it("seals the same value differently each time", async () => {
        const { pub } = await keyPair();
        const a = await seal("x", "ctx", b64.decode(pub));
        const b = await seal("x", "ctx", b64.decode(pub));
        expect(a).not.toBe(b);
    });

    it("refuses another row's context", async () => {
        const { pub, keys } = await keyPair();
        const sealed = await seal(
            "secret",
            "hetzner-token:c1",
            b64.decode(pub),
        );
        await expect(open(sealed, "hetzner-token:c2", keys)).rejects.toThrow();
    });

    it("refuses tampered ciphertext", async () => {
        const { pub, keys } = await keyPair();
        const sealed = await seal("secret", "ctx", b64.decode(pub));
        const parts = sealed.split(".");
        const ct = b64.decode(parts[3] as string);
        ct[0] = (ct[0] as number) ^ 1;
        parts[3] = b64.encode(ct);
        await expect(open(parts.join("."), "ctx", keys)).rejects.toThrow();
    });

    it("refuses with a different private key", async () => {
        const a = await keyPair();
        const b = await keyPair();
        const sealed = await seal("secret", "ctx", b64.decode(a.pub));
        await expect(open(sealed, "ctx", b.keys)).rejects.toThrow();
    });
});

async function files(dir: string): Promise<string[]> {
    const entries = await readdir(dir, { withFileTypes: true });
    const nested = await Promise.all(
        entries.map((e) =>
            e.isDirectory() ? files(join(dir, e.name)) : [join(dir, e.name)],
        ),
    );
    return nested.flat();
}

it("web code never imports the worker's open()", async () => {
    const offenders: string[] = [];
    for (const file of await files("src")) {
        if (!/\.(ts|tsx)$/.test(file) || file.endsWith(".test.ts")) continue;
        const source = await readFile(file, "utf8");
        if (/worker\/src\/open|SNIPE_SEALING_PRIVATE_KEY/.test(source))
            offenders.push(file);
    }
    expect(offenders).toEqual([]);
});
