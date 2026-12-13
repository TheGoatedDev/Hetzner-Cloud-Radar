// Prints a new sealing key pair. Public key goes to the web app, private key to the worker only.
// Run: node scripts/sealing-keygen.ts
const pair = (await crypto.subtle.generateKey({ name: "X25519" }, true, [
    "deriveBits",
])) as CryptoKeyPair;
const enc = (b: ArrayBuffer) => Buffer.from(b).toString("base64url");
console.log(
    `SNIPE_SEALING_PUBLIC_KEY=${enc(await crypto.subtle.exportKey("raw", pair.publicKey))}`,
);
console.log(
    `SNIPE_SEALING_PRIVATE_KEY=${enc(await crypto.subtle.exportKey("pkcs8", pair.privateKey))}`,
);
