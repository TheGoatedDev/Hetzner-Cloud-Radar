"use client";

import { useRouter } from "next/navigation";
import posthog from "posthog-js";
import { useEffect, useRef, useState } from "react";
import type { HostedSnipeStatus } from "@/lib/db/schema";

const button =
    "min-h-11 rounded-edge border border-hairline-strong px-4 py-2 font-mono text-xs text-ink hover:border-accent hover:text-accent disabled:opacity-50";

export function SnipeActions({
    id,
    name,
    status,
    dryRun,
}: {
    id: string;
    name: string;
    status: HostedSnipeStatus;
    dryRun: boolean;
}) {
    const router = useRouter();
    const [busy, setBusy] = useState(false);
    const [confirmLive, setConfirmLive] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const warning = useRef<HTMLSpanElement>(null);
    // Move focus to the billing warning so it is read before the confirm button.
    useEffect(() => {
        if (confirmLive) warning.current?.focus();
    }, [confirmLive]);
    const forSnipe = (prefix: string) => (
        <span className="sr-only">
            {prefix}
            {name}
        </span>
    );

    if (status === "cancelled" || status === "fulfilled") return null;
    // Dry run and live only matter while the worker runs the snipe.
    const running = status === "checking" || status === "watching";

    async function send(body: Record<string, unknown>) {
        setBusy(true);
        setError(null);
        const res = await fetch(`/api/snipes/${id}`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(body),
        });
        setBusy(false);
        if (!res.ok) {
            const data = (await res.json().catch(() => null)) as {
                error?: string;
            } | null;
            setError(data?.error ?? "That did not work. Try again.");
            return;
        }
        if (body.action === "cancel") posthog.capture("snipe_cancelled");
        setConfirmLive(false);
        router.refresh();
    }

    return (
        <div className="flex flex-col gap-2 pt-1">
            <div className="flex flex-wrap gap-3 sm:flex-nowrap">
                {status === "paused" || status === "invalid" ? (
                    <button
                        type="button"
                        disabled={busy}
                        className={button}
                        onClick={() => send({ action: "resume" })}
                    >
                        Check again{forSnipe(" for ")}
                    </button>
                ) : null}
                {!running ? null : dryRun ? (
                    <button
                        type="button"
                        disabled={busy}
                        className={button}
                        onClick={() => setConfirmLive(true)}
                    >
                        Go live{forSnipe(" for ")}…
                    </button>
                ) : (
                    <button
                        type="button"
                        disabled={busy}
                        className={button}
                        onClick={() =>
                            send({ action: "dry-run", dryRun: true })
                        }
                    >
                        Switch to dry run{forSnipe(" for ")}
                    </button>
                )}
                <button
                    type="button"
                    disabled={busy}
                    className={button}
                    onClick={() => send({ action: "cancel" })}
                >
                    Cancel snipe{forSnipe(" ")}
                </button>
            </div>
            {confirmLive ? (
                <div className="flex flex-wrap items-center gap-3 font-sans text-sm text-ink">
                    <span ref={warning} tabIndex={-1} className="outline-none">
                        Radar will create billed servers in your Hetzner project
                        as soon as a target is in stock.
                    </span>
                    <button
                        type="button"
                        disabled={busy}
                        className="min-h-11 rounded-edge bg-accent px-4 py-2 font-mono text-xs font-medium text-paper hover:bg-accent-deep"
                        onClick={() =>
                            send({
                                action: "dry-run",
                                dryRun: false,
                                confirmBilling: true,
                            })
                        }
                    >
                        Yes, go live
                    </button>
                    <button
                        type="button"
                        className={button}
                        onClick={() => setConfirmLive(false)}
                    >
                        Not yet
                    </button>
                </div>
            ) : null}
            {error ? (
                <p role="alert" className="font-mono text-sm text-down">
                    <span aria-hidden="true">✕ </span>
                    {error}
                </p>
            ) : null}
        </div>
    );
}
