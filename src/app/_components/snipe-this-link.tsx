"use client";

import posthog from "posthog-js";
import type { Stock } from "@/lib/schema";
import { snipeHref } from "@/lib/snipes/form";

/** "Snipe this" for a sold-out type in one datacentre; renders nothing otherwise. */
export function SnipeThisLink({
    type,
    dc,
    stock,
    source,
    className,
}: {
    type: string;
    dc: string;
    stock: Stock;
    source: "popover" | "server_page";
    className?: string;
}) {
    if (stock !== "sold-out") return null;
    return (
        <a
            href={snipeHref(type, dc)}
            onClick={() => posthog.capture("snipe_entry_clicked", { source })}
            className={
                className ??
                "font-mono text-2xs tracking-wide text-accent underline underline-offset-4 hover:text-accent-deep"
            }
        >
            Snipe this
        </a>
    );
}
