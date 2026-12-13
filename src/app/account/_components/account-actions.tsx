"use client";

import posthog from "posthog-js";
import { useState } from "react";
import { authClient } from "@/lib/auth/client";

export function AccountActions() {
    const [confirming, setConfirming] = useState(false);
    const [message, setMessage] = useState<string | null>(null);
    const [error, setError] = useState<string | null>(null);

    async function signOut() {
        setError(null);
        // Leave the page only once the session is really gone.
        const result = await authClient.signOut().catch(() => null);
        if (!result || result.error) {
            setError("Could not sign out. Try again.");
            return;
        }
        posthog.reset();
        window.location.assign("/");
    }

    async function deleteAccount() {
        setError(null);
        const result = await authClient
            .deleteUser({ callbackURL: "/?account=deleted" })
            .catch(() => null);
        if (!result) {
            setError(
                "Could not reach Radar. Check your connection and try again.",
            );
            return;
        }
        const { data, error } = result;
        if (error) {
            setError(
                error.message ?? "Could not delete the account. Try again.",
            );
            return;
        }
        // Fresh sessions delete at once; older ones get a confirmation email first.
        if ((data as { message?: string } | null)?.message === "User deleted") {
            posthog.reset();
            window.location.assign("/");
            return;
        }
        posthog.capture("account_deletion_requested");
        setMessage("Check your email to confirm deleting the account.");
    }

    const ghost =
        "inline-flex min-h-10 shrink-0 items-center border border-hairline-strong px-3 text-sm text-ink transition-colors hover:border-accent hover:text-accent";

    return (
        <div className="flex flex-col">
            <div className="flex items-center justify-between gap-4 border-b border-hairline py-3">
                <div>
                    <p className="font-bold text-ink">Sign out</p>
                    <p className="text-sm text-ink-soft">
                        Ends this session on this device.
                    </p>
                </div>
                <button type="button" onClick={signOut} className={ghost}>
                    Sign out
                </button>
            </div>
            <section className="mt-12 flex flex-col gap-4">
                <h2 className="border-b border-hairline-strong pb-3 text-xl font-bold tracking-tight text-ink">
                    Delete account
                </h2>
                <p className="max-w-[62ch] text-base leading-[1.55] text-ink-soft">
                    Removes your Hetzner connections, their sealed tokens, and
                    your Hosted snipes. Servers already created stay in your
                    Hetzner project.
                </p>
                {confirming ? (
                    <div className="flex flex-wrap gap-2">
                        <button
                            type="button"
                            onClick={deleteAccount}
                            className="min-h-10 bg-down px-4 text-sm font-bold text-on-accent"
                        >
                            Yes, delete my account
                        </button>
                        <button
                            type="button"
                            onClick={() => setConfirming(false)}
                            className={ghost}
                        >
                            Keep it
                        </button>
                    </div>
                ) : (
                    <div>
                        <button
                            type="button"
                            onClick={() => setConfirming(true)}
                            className="inline-flex min-h-10 items-center border border-down-edge px-3 text-sm text-down transition-colors hover:border-down"
                        >
                            Delete account…
                        </button>
                    </div>
                )}
                {message ? (
                    <output
                        aria-live="polite"
                        className="border border-hairline-strong bg-paper-raised px-4 py-3 text-base text-ink"
                    >
                        {message}
                    </output>
                ) : null}
            </section>
            {error ? (
                <p role="alert" className="mt-4 text-sm text-down">
                    <span aria-hidden="true">✕ </span>
                    {error}
                </p>
            ) : null}
        </div>
    );
}
