"use client";

import posthog from "posthog-js";
import { useEffect } from "react";

/** Ties this browser's events to the signed-in user, matching server-side captures. */
export function PostHogIdentify({ id, email }: { id: string; email: string }) {
    useEffect(() => {
        if (posthog.get_distinct_id() !== id) posthog.identify(id, { email });
    }, [id, email]);
    return null;
}
