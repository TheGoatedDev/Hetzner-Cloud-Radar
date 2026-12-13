import type { HostedSnipeStatus } from "@/lib/db/schema";

export const STATUS_LABEL: Record<HostedSnipeStatus, string> = {
    checking: "Checking",
    watching: "Watching",
    invalid: "Invalid",
    paused: "Paused",
    fulfilled: "Fulfilled",
    cancelled: "Cancelled",
};

/** Statuses the worker still acts on; the dashboard refreshes while any are shown. */
export const LIVE_STATUSES: HostedSnipeStatus[] = ["checking", "watching"];
