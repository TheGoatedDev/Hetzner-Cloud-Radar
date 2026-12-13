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
        window.location.assign("/");
    }

    async function deleteAccount() {
        setError(null);
        const result = await authClient
            .deleteUser({ callbackURL: "/" })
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
            posthog.capture("account_deleted");
            window.location.assign("/");
            return;
        }
        posthog.capture("account_deletion_requested");
        setMessage("Check your email to confirm deleting the account.");
    }

    const secondary =
        "min-h-11 rounded-edge border border-hairline-strong px-5 py-2 font-mono text-sm text-ink hover:border-accent hover:text-accent";

    return (
        <div className="flex flex-col gap-6">
            <div>
                <button type="button" onClick={signOut} className={secondary}>
                    Sign out
                </button>
            </div>
            <div className="flex flex-col gap-3 border-t border-hairline pt-6">
                <h2 className="text-base font-medium text-ink">
                    Delete account
                </h2>
                <p className="max-w-[60ch] font-sans text-base leading-[1.55] text-ink-soft">
                    Removes your Hetzner connections, their sealed tokens, and
                    your Hosted snipes. Servers already created stay in your
                    Hetzner project.
                </p>
                {confirming ? (
                    <div className="flex flex-wrap gap-3">
                        <button
                            type="button"
                            onClick={deleteAccount}
                            className="min-h-11 rounded-edge bg-down px-5 py-2 font-mono text-sm font-medium text-paper"
                        >
                            Yes, delete my account
                        </button>
                        <button
                            type="button"
                            onClick={() => setConfirming(false)}
                            className={secondary}
                        >
                            Keep it
                        </button>
                    </div>
                ) : (
                    <div>
                        <button
                            type="button"
                            onClick={() => setConfirming(true)}
                            className={secondary}
                        >
                            Delete account…
                        </button>
                    </div>
                )}
                {message ? (
                    <output
                        aria-live="polite"
                        className="font-sans text-base text-ink"
                    >
                        {message}
                    </output>
                ) : null}
                {error ? (
                    <p role="alert" className="font-mono text-sm text-down">
                        <span aria-hidden="true">✕ </span>
                        {error}
                    </p>
                ) : null}
            </div>
        </div>
    );
}
