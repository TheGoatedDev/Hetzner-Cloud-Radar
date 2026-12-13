// Sealed box shared by web (seal, public key only) and worker (open, private key).
// v1: X25519 ECDH with an ephemeral key, HKDF-SHA256, AES-256-GCM.
// Layout: "v1.<ephemeral pub>.<iv>.<ciphertext>", each base64url.

export const VERSION = "v1";
const INFO = new TextEncoder().encode("hetzner-cloud-radar/seal/v1");

export const b64 = {
    encode: (bytes: ArrayBuffer | Uint8Array) =>
        Buffer.from(
            bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes),
        ).toString("base64url"),
    decode: (text: string): Uint8Array<ArrayBuffer> =>
        new Uint8Array(Buffer.from(text, "base64url")),
};

/** AES key for one seal, bound to both public keys. */
export async function deriveKey(
    sharedSecret: ArrayBuffer,
    ephemeralPublic: Uint8Array<ArrayBuffer>,
    recipientPublic: Uint8Array<ArrayBuffer>,
): Promise<CryptoKey> {
    const ikm = await crypto.subtle.importKey(
        "raw",
        sharedSecret,
        "HKDF",
        false,
        ["deriveKey"],
    );
    const salt = new Uint8Array([...ephemeralPublic, ...recipientPublic]);
    return crypto.subtle.deriveKey(
        { name: "HKDF", hash: "SHA-256", salt, info: INFO },
        ikm,
        { name: "AES-GCM", length: 256 },
        false,
        ["encrypt", "decrypt"],
    );
}

/** What a sealed value is for, e.g. `hetzner-token:<connection id>`; must match on open. */
export const aad = (context: string) => new TextEncoder().encode(context);
