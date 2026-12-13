// Worker only: the private key must never reach the web app (see docs/adr/0004).
import { aad, b64, deriveKey, VERSION } from "../../src/lib/sealing/format";

export type SealingKeys = {
    privateKey: CryptoKey;
    publicKey: Uint8Array<ArrayBuffer>;
};

/** Private key as PKCS#8 base64url, public key as raw base64url (from scripts/sealing-keygen.ts). */
export async function importSealingKeys(
    privateKeyB64: string,
    publicKeyB64: string,
): Promise<SealingKeys> {
    return {
        privateKey: await crypto.subtle.importKey(
            "pkcs8",
            b64.decode(privateKeyB64),
            { name: "X25519" },
            false,
            ["deriveBits"],
        ),
        publicKey: b64.decode(publicKeyB64),
    };
}

export async function open(
    sealed: string,
    context: string,
    keys: SealingKeys,
): Promise<string> {
    const [version, eph, iv, ciphertext] = sealed.split(".");
    if (version !== VERSION || !eph || !iv || !ciphertext) {
        throw new Error("unrecognised sealed value");
    }
    const ephemeralPublic = b64.decode(eph);
    const ephemeral = await crypto.subtle.importKey(
        "raw",
        ephemeralPublic,
        { name: "X25519" },
        false,
        [],
    );
    const shared = await crypto.subtle.deriveBits(
        { name: "X25519", public: ephemeral },
        keys.privateKey,
        256,
    );
    const key = await deriveKey(shared, ephemeralPublic, keys.publicKey);
    const plaintext = await crypto.subtle.decrypt(
        { name: "AES-GCM", iv: b64.decode(iv), additionalData: aad(context) },
        key,
        b64.decode(ciphertext),
    );
    return new TextDecoder().decode(plaintext);
}
