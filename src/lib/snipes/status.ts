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

export type SnipeGroup = "attention" | "running" | "done";

/** Dashboard order: snipes that need the user, then running, then finished. */
export const snipeGroup = (status: HostedSnipeStatus): SnipeGroup =>
    status === "invalid" || status === "paused"
        ? "attention"
        : LIVE_STATUSES.includes(status)
          ? "running"
          : "done";

export const STATUS_GLYPH: Record<HostedSnipeStatus, string> = {
    checking: "○",
    watching: "●",
    invalid: "■",
    paused: "■",
    fulfilled: "·",
    cancelled: "·",
};
