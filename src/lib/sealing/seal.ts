import { aad, b64, deriveKey, VERSION } from "./format";

function recipientKey(): Uint8Array<ArrayBuffer> {
    const key = process.env.SNIPE_SEALING_PUBLIC_KEY;
    if (!key) throw new Error("SNIPE_SEALING_PUBLIC_KEY is not set");
    return b64.decode(key);
}

/**
 * Encrypts `plaintext` so only the worker's private key can read it. `context` binds the
 * result to one row and purpose, so a sealed value copied elsewhere fails to open.
 */
export async function seal(
    plaintext: string,
    context: string,
    publicKey: Uint8Array<ArrayBuffer> = recipientKey(),
): Promise<string> {
    const recipient = await crypto.subtle.importKey(
        "raw",
        publicKey,
        { name: "X25519" },
        false,
        [],
    );
    const ephemeral = (await crypto.subtle.generateKey(
        { name: "X25519" },
        true,
        ["deriveBits"],
    )) as CryptoKeyPair;
    const shared = await crypto.subtle.deriveBits(
        { name: "X25519", public: recipient },
        ephemeral.privateKey,
        256,
    );
    const ephemeralPublic = new Uint8Array(
        await crypto.subtle.exportKey("raw", ephemeral.publicKey),
    );
    const key = await deriveKey(shared, ephemeralPublic, publicKey);
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const ciphertext = await crypto.subtle.encrypt(
        { name: "AES-GCM", iv, additionalData: aad(context) },
        key,
        new TextEncoder().encode(plaintext),
    );
    return [
        VERSION,
        b64.encode(ephemeralPublic),
        b64.encode(iv),
        b64.encode(ciphertext),
    ].join(".");
}
