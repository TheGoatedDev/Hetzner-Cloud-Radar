"use client";

import { useRouter } from "next/navigation";
import posthog from "posthog-js";
import { type FormEvent, useId, useState } from "react";

export function ConnectionForm({ next }: { next: string | null }) {
    const router = useRouter();
    const [name, setName] = useState("");
    const [token, setToken] = useState("");
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const nameId = useId();
    const tokenId = useId();
    const errorId = useId();
    const helpId = useId();

    async function onSubmit(e: FormEvent<HTMLFormElement>) {
        e.preventDefault();
        setSaving(true);
        setError(null);
        const res = await fetch("/api/connections", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ name, token }),
        }).catch(() => null);
        if (!res) {
            setSaving(false);
            setError(
                "Could not reach Radar. Check your connection and try again.",
            );
            return;
        }
        const body = (await res.json().catch(() => null)) as {
            error?: string;
        } | null;
        setSaving(false);
        if (!res.ok) {
            setError(body?.error ?? "Could not add the connection. Try again.");
            return;
        }
        posthog.capture("hetzner_connection_added");
        setName("");
        setToken("");
        if (next) router.push(next);
        else router.refresh();
    }

    const input =
        "border-0 border-b-2 border-control-border bg-transparent pb-2 font-mono text-sm text-ink placeholder:text-ink-faint focus:border-accent disabled:opacity-50";
    return (
        <form
            onSubmit={onSubmit}
            className="mt-12 flex max-w-[480px] flex-col gap-5"
            noValidate
        >
            <h2 className="border-b border-hairline-strong pb-3 text-xl font-bold tracking-tight text-ink">
                Add a connection
            </h2>
            <p id={helpId} className="text-sm text-ink-soft">
                A Read &amp; Write token from one Hetzner project.
            </p>
            <label htmlFor={nameId} className="flex flex-col gap-1.5">
                <span className="text-xs text-ink-soft">Name</span>
                <input
                    id={nameId}
                    name="name"
                    required
                    maxLength={60}
                    disabled={saving}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="homelab…"
                    autoComplete="off"
                    className={input}
                />
            </label>
            <label htmlFor={tokenId} className="flex flex-col gap-1.5">
                <span className="text-xs text-ink-soft">API token</span>
                <input
                    id={tokenId}
                    name="token"
                    type="password"
                    required
                    disabled={saving}
                    value={token}
                    onChange={(e) => setToken(e.target.value)}
                    autoComplete="off"
                    spellCheck={false}
                    aria-describedby={error ? `${helpId} ${errorId}` : helpId}
                    aria-invalid={error ? true : undefined}
                    className={input}
                />
            </label>
            <div>
                <button
                    type="submit"
                    disabled={saving}
                    className="min-h-11 bg-accent px-5 py-2 text-sm font-bold text-on-accent transition-colors hover:bg-accent-deep disabled:cursor-not-allowed disabled:opacity-50"
                >
                    {saving ? "Checking token…" : "Add connection"}
                </button>
            </div>
            {error ? (
                <p id={errorId} role="alert" className="text-sm text-down">
                    <span aria-hidden="true">✕ </span>
                    {error}
                </p>
            ) : null}
        </form>
    );
}
