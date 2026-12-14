// posthog-js keeps consent in localStorage, which the server cannot read; this cookie mirrors it.
export const CONSENT_COOKIE = "hcr_analytics";
export const CONSENT_EVENT = "hcr:analytics-consent";

/** Browser: mirror posthog-js consent into a cookie and tell listeners it changed. */
export function syncConsentCookie(granted: boolean) {
    document.cookie = granted
        ? `${CONSENT_COOKIE}=granted; Path=/; Max-Age=31536000; SameSite=Lax`
        : `${CONSENT_COOKIE}=; Path=/; Max-Age=0; SameSite=Lax`;
    window.dispatchEvent(new Event(CONSENT_EVENT));
}

// Carries the signing-in browser's anonymous id through the magic link, which may open in another browser.
export const ANON_ID_PARAM = "ph_anon";
export const ANON_ID_STORAGE_KEY = "hcr:anon-id";
// posthog-js anonymous ids are UUIDv7. Cookieless ids ("cookieless_…") never match, so they never link.
const ANON_ID =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isAnonId(value: string | null | undefined): value is string {
    return typeof value === "string" && ANON_ID.test(value);
}

/** `path` with the anonymous id added, for the magic link's callback URL. */
export function withAnonId(path: string, anonId: string | null): string {
    if (!isAnonId(anonId)) return path;
    const url = new URL(path, "https://radar.invalid");
    url.searchParams.set(ANON_ID_PARAM, anonId);
    return url.pathname + url.search + url.hash;
}

/** Server: the user id only when that browser accepted analytics, else the shared aggregate id. */
export function analyticsId(
    headers: HeadersInit | null | undefined,
    userId: string,
): string {
    const cookie = new Headers(headers ?? undefined).get("cookie") ?? "";
    return cookie.split(/;\s*/).includes(`${CONSENT_COOKIE}=granted`)
        ? userId
        : "server";
}
