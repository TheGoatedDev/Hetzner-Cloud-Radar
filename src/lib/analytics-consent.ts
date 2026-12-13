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
