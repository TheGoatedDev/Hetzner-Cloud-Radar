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

    const ghost =
        "inline-flex min-h-8 items-center border border-hairline-strong px-3 text-xs text-ink transition-colors hover:border-accent hover:text-accent disabled:opacity-50";
    const primary =
        "inline-flex min-h-8 items-center bg-accent px-3 text-xs font-bold text-on-accent transition-colors hover:bg-accent-deep disabled:opacity-50";
    if (connections.length === 0) {
        return (
            <p className="font-sans text-base text-ink-soft">
                No connections yet. Add one below to start sniping.
            </p>
        );
    }
    return (
        <div className="flex flex-col gap-3">
            <ul className="flex flex-col divide-y divide-hairline border-y border-hairline-strong">
                {connections.map((c) => (
                    <li
                        key={c.id}
                        className="flex flex-wrap items-center gap-x-2 gap-y-2 py-3"
                    >
                        <div className="mr-auto flex min-w-0 flex-col">
                            <span className="font-bold text-ink">{c.name}</span>
                            <span
                                className="font-mono text-xs text-ink-soft"
                                translate="no"
                            >
                                token …{c.tokenHint}
                            </span>
                            {c.purgedAt ? (
                                <span className="text-xs text-down">
                                    Token deleted after 7 idle days.
                                </span>
                            ) : null}
                        </div>
                        <button
                            type="button"
                            onClick={() =>
                                edit(reconnecting === c.id ? null : c.id)
                            }
                            aria-expanded={reconnecting === c.id}
                            className={c.purgedAt ? primary : ghost}
                        >
                            {c.purgedAt ? "Reconnect" : "Replace token"}
                        </button>
                        <button
                            type="button"
                            onClick={() => remove(c.id)}
                            disabled={busy}
                            aria-label={`Delete connection ${c.name}`}
                            className={ghost}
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
                                    <span className="text-xs text-ink-soft">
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
                                        className="border-0 border-b-2 border-control-border bg-transparent pb-2 text-sm text-ink focus:border-accent disabled:opacity-50"
                                    />
                                </label>
                                <button
                                    type="submit"
                                    disabled={busy}
                                    className={primary}
                                >
                                    {busy ? "Checking token…" : "Save token"}
                                </button>
                            </form>
                        ) : null}
                    </li>
                ))}
            </ul>
            {error ? (
                <p role="alert" className="text-sm text-down">
                    <span aria-hidden="true">✕ </span>
                    {error}
                </p>
            ) : null}
        </div>
    );
}
