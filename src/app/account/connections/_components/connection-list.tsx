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

    async function remove(id: string) {
        setError(null);
        const res = await fetch(`/api/connections/${id}`, { method: "DELETE" });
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
                                Purged after 7 idle days. Add it again to
                                reconnect.
                            </span>
                        ) : null}
                        <button
                            type="button"
                            onClick={() => remove(c.id)}
                            aria-label={`Delete connection ${c.name}`}
                            className="ml-auto min-h-11 font-mono text-xs text-ink-soft underline underline-offset-4 hover:text-accent"
                        >
                            Delete
                        </button>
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
