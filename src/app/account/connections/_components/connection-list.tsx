"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

type Connection = {
    id: string;
    name: string;
    tokenHint: string;
    createdAt: string;
    purgedAt: string | null;
};

export function ConnectionList({ connections }: { connections: Connection[] }) {
    const router = useRouter();
    const [error, setError] = useState<string | null>(null);
    const [reconnecting, setReconnecting] = useState<string | null>(null);
    const [token, setToken] = useState("");
    const [busy, setBusy] = useState(false);
    const offline =
        "Could not reach Radar. Check your connection and try again.";

    // One token field is shared, so switching connections must clear it:
    // otherwise connection A's token could be saved to connection B.
    function edit(id: string | null) {
        setReconnecting(id);
        setToken("");
        setError(null);
    }

    async function reconnect(id: string) {
        if (busy) return;
        setBusy(true);
        setError(null);
        const res = await fetch(`/api/connections/${id}`, {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ token }),
        }).catch(() => null);
        setBusy(false);
        if (!res) {
            setError(offline);
            return;
        }
        if (!res.ok) {
            const body = (await res.json().catch(() => null)) as {
                error?: string;
            } | null;
            setError(body?.error ?? "Could not reconnect. Try again.");
            return;
        }
        setReconnecting(null);
        setToken("");
        router.refresh();
    }

    async function remove(id: string) {
        if (busy) return;
        setBusy(true);
        setError(null);
        const res = await fetch(`/api/connections/${id}`, {
            method: "DELETE",
        }).catch(() => null);
        setBusy(false);
        if (!res) {
            setError(offline);
            return;
        }
        if (!res.ok) {
            setError("Could not delete the connection. Try again.");
            return;
        }
        router.refresh();
    }

    if (connections.length === 0) {
        return (
            <p className="font-sans text-base text-ink-soft">
                No connections yet. Add one below to start sniping.
            </p>
        );
    }
    return (
        <div className="flex flex-col gap-3">
            <ul className="flex flex-col divide-y divide-hairline border-y border-hairline">
                {connections.map((c) => (
                    <li
                        key={c.id}
                        className="flex flex-wrap items-center gap-x-6 gap-y-2 py-3"
                    >
                        <span className="font-mono text-sm text-ink">
                            {c.name}
                        </span>
                        <span
                            className="font-mono text-xs text-ink-soft"
                            translate="no"
                        >
                            token …{c.tokenHint}
                        </span>
                        {c.purgedAt ? (
                            <span className="font-mono text-xs text-down">
                                Token deleted after 7 idle days.
                            </span>
                        ) : null}
                        <button
                            type="button"
                            onClick={() =>
                                edit(reconnecting === c.id ? null : c.id)
                            }
                            aria-expanded={reconnecting === c.id}
                            className="min-h-11 font-mono text-xs text-ink-soft underline underline-offset-4 hover:text-accent"
                        >
                            {c.purgedAt ? "Reconnect" : "Replace token"}
                        </button>
                        <button
                            type="button"
                            onClick={() => remove(c.id)}
                            disabled={busy}
                            aria-label={`Delete connection ${c.name}`}
                            className="ml-auto min-h-11 font-mono text-xs text-ink-soft underline underline-offset-4 hover:text-accent"
                        >
                            Delete
                        </button>
                        {reconnecting === c.id ? (
                            <form
                                className="flex w-full flex-wrap items-end gap-3"
                                onSubmit={(e) => {
                                    e.preventDefault();
                                    reconnect(c.id);
                                }}
                            >
                                <label className="flex min-w-0 flex-1 flex-col gap-1.5">
                                    <span className="text-xs tracking-wide text-ink-faint">
                                        New API token for {c.name}
                                    </span>
                                    <input
                                        type="password"
                                        value={token}
                                        onChange={(e) =>
                                            setToken(e.target.value)
                                        }
                                        autoComplete="off"
                                        spellCheck={false}
                                        disabled={busy}
                                        className="border-0 border-b-2 border-control-border bg-transparent pb-2 font-mono text-sm text-ink focus:border-accent disabled:opacity-50"
                                    />
                                </label>
                                <button
                                    type="submit"
                                    disabled={busy}
                                    className="min-h-11 rounded-edge bg-accent px-4 py-2 font-mono text-xs font-medium text-paper hover:bg-accent-deep disabled:opacity-50"
                                >
                                    {busy ? "Checking token…" : "Save token"}
                                </button>
                            </form>
                        ) : null}
                    </li>
                ))}
            </ul>
            {error ? (
                <p role="alert" className="font-mono text-sm text-down">
                    <span aria-hidden="true">✕ </span>
                    {error}
                </p>
            ) : null}
        </div>
    );
}
