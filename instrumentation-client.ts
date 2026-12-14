import posthog from "posthog-js";
import {
    ANON_ID_PARAM,
    ANON_ID_STORAGE_KEY,
    isAnonId,
    syncConsentCookie,
} from "@/lib/analytics-consent";

const token = process.env.NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN;
const host = process.env.NEXT_PUBLIC_POSTHOG_HOST;

if (!token) {
    if (process.env.NODE_ENV !== "production") {
        throw new Error(
            "NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN variable required by PostHog is missing or un-configured, this causes events to be silently missed. This error stops appearing once NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN is configured",
        );
    }
} else if (!host) {
    if (process.env.NODE_ENV !== "production") {
        throw new Error(
            "NEXT_PUBLIC_POSTHOG_HOST variable required by PostHog is missing or un-configured, this causes events to be silently missed. This error stops appearing once NEXT_PUBLIC_POSTHOG_HOST is configured",
        );
    }
} else {
    posthog.init(token, {
        api_host: host,
        ui_host: "https://eu.posthog.com",
        defaults: "2026-01-30",
        cookieless_mode: "on_reject",
        capture_exceptions: true,
        debug: process.env.NODE_ENV === "development",
    });
    syncConsentCookie(posthog.get_explicit_consent_status() === "granted");
    // Account deletion confirmed from the email lands here; drop the deleted user's identity.
    const url = new URL(window.location.href);
    if (url.searchParams.get("account") === "deleted") {
        posthog.reset();
        url.searchParams.delete("account");
        history.replaceState(null, "", url);
    }
    // Magic link landing: keep the pre-sign-in anonymous id for PostHogIdentify, off the URL.
    const anonId = url.searchParams.get(ANON_ID_PARAM);
    if (anonId !== null) {
        try {
            // A fresh landing replaces any id an earlier sign-in in this tab left behind.
            if (isAnonId(anonId))
                sessionStorage.setItem(ANON_ID_STORAGE_KEY, anonId);
            else sessionStorage.removeItem(ANON_ID_STORAGE_KEY);
        } catch {}
        url.searchParams.delete(ANON_ID_PARAM);
        history.replaceState(null, "", url);
    }
}

export { posthog };
