"use client";

import posthog from "posthog-js";
import { useEffect } from "react";
import { CONSENT_EVENT, claimAnonId } from "@/lib/analytics-consent";

function claimStoredAnonId(userId: string, take: boolean) {
    try {
        return claimAnonId(sessionStorage, userId, take);
    } catch {
        return null;
    }
}

/** Ties this browser's events to the signed-in user once analytics consent is granted. */
export function PostHogIdentify({ id, email }: { id: string; email: string }) {
    useEffect(() => {
        // Before consent posthog-js drops $identify, so wait for the banner's Accept.
        const identify = () => {
            const granted = posthog.get_explicit_consent_status() === "granted";
            // Claim it even before consent, so another account in this tab cannot use it.
            const anonId = claimStoredAnonId(id, granted);
            if (!granted) return;
            const before = posthog.get_distinct_id();
            posthog.identify(id, { email });
            // The magic link can open in another browser; link the one that asked for it.
            // identify already merges this browser's own anonymous id.
            if (anonId && anonId !== before) posthog.alias(anonId);
        };
        identify();
        window.addEventListener(CONSENT_EVENT, identify);
        return () => window.removeEventListener(CONSENT_EVENT, identify);
    }, [id, email]);
    return null;
}
