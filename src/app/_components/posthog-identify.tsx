"use client";

import posthog from "posthog-js";
import { useEffect } from "react";
import { CONSENT_EVENT } from "@/lib/analytics-consent";

/** Ties this browser's events to the signed-in user once analytics consent is granted. */
export function PostHogIdentify({ id, email }: { id: string; email: string }) {
    useEffect(() => {
        // Before consent posthog-js drops $identify, so wait for the banner's Accept.
        const identify = () => {
            if (posthog.get_explicit_consent_status() === "granted")
                posthog.identify(id, { email });
        };
        identify();
        window.addEventListener(CONSENT_EVENT, identify);
        return () => window.removeEventListener(CONSENT_EVENT, identify);
    }, [id, email]);
    return null;
}
