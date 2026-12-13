"use client";

import type { HostedSnipeStatus } from "@/lib/db/schema";

// Cancel and dry-run toggle arrive in a later slice.
export function SnipeActions(_props: {
    id: string;
    status: HostedSnipeStatus;
    dryRun: boolean;
}) {
    return null;
}
