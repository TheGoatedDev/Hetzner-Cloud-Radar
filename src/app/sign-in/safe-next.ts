const FALLBACK = "/snipes";
const BASE = "https://radar.invalid";

/**
 * Only same-site paths, so the sign-in link cannot redirect anywhere else.
 * Takes the raw query value: repeated `?next=` arrives as an array.
 */
export function safeNext(next: string | string[] | undefined): string {
    if (typeof next !== "string" || !next.startsWith("/")) return FALLBACK;
    // URL parsing strips tabs and newlines, so "/\t/evil" would become "//evil".
    // biome-ignore lint/suspicious/noControlCharactersInRegex: rejecting them is the point.
    if (/[\u0000-\u001f\u007f\\]/.test(next)) return FALLBACK;
    const parsed = new URL(next, BASE);
    return parsed.origin === BASE ? next : FALLBACK;
}
