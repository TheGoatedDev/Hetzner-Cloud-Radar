"use client";

import { useRouter } from "next/navigation";
import posthog from "posthog-js";
import { useId, useRef, useState } from "react";
import type { HostedSnipeStatus } from "@/lib/db/schema";

const button =
    "min-h-8 whitespace-nowrap border border-hairline-strong px-3 text-xs text-ink transition-colors hover:border-accent hover:text-accent disabled:opacity-50";
const primary =
    "min-h-8 whitespace-nowrap bg-accent px-3 text-xs font-bold text-on-accent transition-colors hover:bg-accent-deep disabled:opacity-50";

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
    const [error, setError] = useState<string | null>(null);
    // Native modal dialog: traps focus, closes on Esc, returns focus to Go live.
    const dialog = useRef<HTMLDialogElement>(null);
    const titleId = useId();
    const bodyId = useId();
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
        }).catch(() => null);
        setBusy(false);
        dialog.current?.close();
        if (!res) {
            setError(
                "Could not reach Radar. Check your connection and try again.",
            );
            return;
        }
        if (!res.ok) {
            const data = (await res.json().catch(() => null)) as {
                error?: string;
            } | null;
            setError(data?.error ?? "That did not work. Try again.");
            return;
        }
        if (body.action === "cancel") posthog.capture("snipe_cancelled");
        router.refresh();
    }

    return (
        <div className="flex flex-col gap-2 pt-1">
            <div className="flex flex-wrap gap-2 sm:flex-nowrap sm:justify-end">
                {status === "paused" || status === "invalid" ? (
                    <button
                        type="button"
                        disabled={busy}
                        className={primary}
                        onClick={() => send({ action: "resume" })}
                    >
                        Check again{forSnipe(" for ")}
                    </button>
                ) : null}
                {!running ? null : dryRun ? (
                    <button
                        type="button"
                        disabled={busy}
                        className={primary}
                        aria-haspopup="dialog"
                        onClick={() => dialog.current?.showModal()}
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
            {running && dryRun ? (
                <dialog
                    ref={dialog}
                    aria-labelledby={titleId}
                    aria-describedby={bodyId}
                    className="m-auto w-[min(28rem,calc(100vw-2rem))] border border-hairline-strong bg-paper-raised p-6 text-ink shadow-[0_8px_24px_oklch(0_0_0/0.5)] backdrop:bg-black/50"
                >
                    <div className="flex flex-col gap-4">
                        <h2
                            id={titleId}
                            className="text-base font-bold text-ink"
                        >
                            Go live with {name}?
                        </h2>
                        <p
                            id={bodyId}
                            className="font-sans text-base text-ink-soft"
                        >
                            Radar will create billed servers in your Hetzner
                            project as soon as a target is in stock. Hetzner
                            bills each one for at least an hour.
                        </p>
                        <div className="flex flex-wrap gap-3">
                            <button
                                type="button"
                                disabled={busy}
                                className="min-h-10 bg-accent px-4 text-sm font-bold text-on-accent transition-colors hover:bg-accent-deep disabled:opacity-50"
                                onClick={() =>
                                    send({
                                        action: "dry-run",
                                        dryRun: false,
                                        confirmBilling: true,
                                    })
                                }
                            >
                                {busy ? "Going live…" : "Yes, go live"}
                            </button>
                            {/* Safe choice gets initial focus. */}
                            <button
                                type="button"
                                // biome-ignore lint/a11y/noAutofocus: focus belongs on the safe option when a modal opens.
                                autoFocus
                                className="min-h-10 border border-hairline-strong px-4 text-sm text-ink transition-colors hover:border-accent hover:text-accent"
                                onClick={() => dialog.current?.close()}
                            >
                                Not yet
                            </button>
                        </div>
                    </div>
                </dialog>
            ) : null}
            {error ? (
                <p role="alert" className="text-sm text-down">
                    <span aria-hidden="true">✕ </span>
                    {error}
                </p>
            ) : null}
        </div>
    );
}
