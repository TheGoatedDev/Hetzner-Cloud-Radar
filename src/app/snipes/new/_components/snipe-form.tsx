"use client";

import { useRouter } from "next/navigation";
import posthog from "posthog-js";
import { type FormEvent, useId, useState } from "react";
import {
    formatCandidate,
    formatEuro,
    parseLabels,
    parseList,
    parseRef,
    worstCaseHourly,
} from "@/lib/snipes/form";

const input =
    "border-0 border-b-2 border-control-border bg-transparent pb-2 font-mono text-sm text-ink placeholder:text-ink-faint focus:border-accent disabled:opacity-50";
const area = `${input} min-h-20 resize-y border-2 border-control-border p-2`;
const labelText = "text-xs tracking-wide text-ink-faint";

function Field({
    label,
    hint,
    children,
}: {
    label: string;
    hint?: string;
    children: (props: { id: string; describedBy?: string }) => React.ReactNode;
}) {
    const id = useId();
    const hintId = useId();
    return (
        <div className="flex flex-col gap-1.5">
            <label htmlFor={id} className={labelText}>
                {label}
            </label>
            {children({ id, describedBy: hint ? hintId : undefined })}
            {hint ? (
                <p id={hintId} className="font-sans text-sm text-ink-soft">
                    {hint}
                </p>
            ) : null}
        </div>
    );
}

export function SnipeForm({
    connections,
    prices,
    initialTarget,
    maxCount,
}: {
    connections: { id: string; name: string }[];
    prices: Record<string, number>;
    initialTarget: string;
    maxCount: number;
}) {
    const router = useRouter();
    const [connectionId, setConnectionId] = useState(connections[0]?.id ?? "");
    const [name, setName] = useState(
        initialTarget
            .split("@")[0]
            ?.toLowerCase()
            .replace(/[^a-z0-9-]/g, "") || "web",
    );
    const [target, setTarget] = useState(initialTarget.toLowerCase());
    const [count, setCount] = useState(1);
    const [image, setImage] = useState("ubuntu-24.04");
    const [sshKeys, setSshKeys] = useState("");
    const [serverName, setServerName] = useState("{snipe}-{n}");
    const [firewalls, setFirewalls] = useState("");
    const [networks, setNetworks] = useState("");
    const [placementGroup, setPlacementGroup] = useState("");
    const [labels, setLabels] = useState("");
    const [ipv4, setIpv4] = useState(true);
    const [ipv6, setIpv6] = useState(true);
    const [userData, setUserData] = useState("");
    const [confirmBilling, setConfirmBilling] = useState(false);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const errorId = useId();
    const dryRunHint = useId();

    const candidates = parseList(target.toLowerCase());
    const hourly = worstCaseHourly(prices, candidates, count);

    async function onSubmit(e: FormEvent<HTMLFormElement>) {
        e.preventDefault();
        setError(null);
        // Two submit buttons: "Start snipe" and "Start dry run instead".
        const submitter = (e.nativeEvent as SubmitEvent).submitter;
        const dryRun = submitter?.getAttribute("value") === "dry-run";
        const parsedLabels = parseLabels(labels);
        if (typeof parsedLabels === "string") {
            setError(parsedLabels);
            return;
        }
        if (!dryRun && !confirmBilling) {
            setError(
                "Confirm you understand Hetzner bills each server this snipe creates.",
            );
            return;
        }
        setSaving(true);
        const res = await fetch("/api/snipes", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                connectionId,
                name,
                count,
                target: candidates,
                dryRun,
                confirmBilling,
                server: {
                    name: serverName,
                    image: parseRef(image.trim()),
                    ssh_keys: parseList(sshKeys).map(parseRef),
                    firewalls: parseList(firewalls).map(parseRef),
                    networks: parseList(networks).map(parseRef),
                    placement_group: placementGroup.trim()
                        ? parseRef(placementGroup.trim())
                        : undefined,
                    labels: parsedLabels,
                    public_net: { enable_ipv4: ipv4, enable_ipv6: ipv6 },
                    user_data: userData || undefined,
                },
            }),
        });
        const body = (await res.json().catch(() => null)) as {
            id?: string;
            error?: string;
        } | null;
        setSaving(false);
        if (!res.ok) {
            setError(body?.error ?? "Could not create the snipe. Try again.");
            return;
        }
        posthog.capture("snipe_created", {
            candidates: candidates.length,
            count,
            dry_run: dryRun,
        });
        router.push("/snipes");
    }

    const field = (
        label: string,
        value: string,
        set: (v: string) => void,
        hint?: string,
        placeholder?: string,
    ) => (
        <Field label={label} hint={hint}>
            {({ id, describedBy }) => (
                <input
                    id={id}
                    value={value}
                    onChange={(e) => set(e.target.value)}
                    aria-describedby={describedBy}
                    autoComplete="off"
                    spellCheck={false}
                    className={input}
                    placeholder={placeholder}
                />
            )}
        </Field>
    );
    const network = [ipv4 && "IPv4", ipv6 && "IPv6"].filter(Boolean).join("+");

    return (
        <form onSubmit={onSubmit} className="flex flex-col gap-8" noValidate>
            <div className="flex flex-col gap-4">
                <Field
                    label="Targets, best first"
                    hint="One type@datacentre per line or comma, e.g. cx23@fsn1. Radar takes the best one in stock."
                >
                    {({ id, describedBy }) => (
                        <textarea
                            id={id}
                            value={target}
                            onChange={(e) => setTarget(e.target.value)}
                            aria-describedby={describedBy}
                            spellCheck={false}
                            className={area}
                            placeholder="cx23@fsn1…"
                        />
                    )}
                </Field>
                <div className="grid gap-x-6 gap-y-4 sm:grid-cols-2">
                    <Field label="Hetzner connection">
                        {({ id }) => (
                            <select
                                id={id}
                                value={connectionId}
                                onChange={(e) =>
                                    setConnectionId(e.target.value)
                                }
                                className={`${input} min-h-11`}
                            >
                                {connections.map((c) => (
                                    <option key={c.id} value={c.id}>
                                        {c.name}
                                    </option>
                                ))}
                            </select>
                        )}
                    </Field>
                    <Field label={`Servers to create (max ${maxCount})`}>
                        {({ id }) => (
                            <input
                                id={id}
                                type="number"
                                min={1}
                                max={maxCount}
                                value={count}
                                onChange={(e) =>
                                    setCount(Number(e.target.value))
                                }
                                className={input}
                            />
                        )}
                    </Field>
                    {field("Image", image, setImage, "Name or ID.")}
                    {field(
                        "SSH keys",
                        sshKeys,
                        setSshKeys,
                        "Names or IDs in that project, comma-separated.",
                        "laptop…",
                    )}
                </div>

                <details>
                    <summary className="min-h-11 cursor-pointer py-3 font-mono text-sm text-ink hover:text-accent">
                        Server options{" "}
                        <span className="text-ink-faint">
                            (name {name || "unset"}, {network || "no public IP"}
                            )
                        </span>
                    </summary>
                    <div className="mt-2 grid gap-x-6 gap-y-4 sm:grid-cols-2">
                        {field(
                            "Snipe name",
                            name,
                            setName,
                            "Lowercase letters, digits and -.",
                        )}
                        {field(
                            "Server name template",
                            serverName,
                            setServerName,
                            "Must contain {n}; {snipe} is the snipe name.",
                        )}
                        {field("Firewalls", firewalls, setFirewalls)}
                        {field("Networks", networks, setNetworks)}
                        {field(
                            "Placement group",
                            placementGroup,
                            setPlacementGroup,
                        )}
                        <fieldset className="flex flex-col gap-0.5">
                            <legend className={`${labelText} pb-1.5`}>
                                Public network
                            </legend>
                            <label className="flex min-h-11 items-center gap-2 font-mono text-sm text-ink">
                                <input
                                    type="checkbox"
                                    checked={ipv4}
                                    onChange={(e) => setIpv4(e.target.checked)}
                                />
                                IPv4
                            </label>
                            <label className="flex min-h-11 items-center gap-2 font-mono text-sm text-ink">
                                <input
                                    type="checkbox"
                                    checked={ipv6}
                                    onChange={(e) => setIpv6(e.target.checked)}
                                />
                                IPv6
                            </label>
                        </fieldset>
                        <Field label="Labels" hint="key=value, one per line.">
                            {({ id, describedBy }) => (
                                <textarea
                                    id={id}
                                    value={labels}
                                    onChange={(e) => setLabels(e.target.value)}
                                    aria-describedby={describedBy}
                                    spellCheck={false}
                                    className={area}
                                />
                            )}
                        </Field>
                    </div>
                    <div className="mt-4">
                        <Field
                            label="Cloud-init user data"
                            hint="Encrypted like your token; only the worker can read it."
                        >
                            {({ id, describedBy }) => (
                                <textarea
                                    id={id}
                                    value={userData}
                                    onChange={(e) =>
                                        setUserData(e.target.value)
                                    }
                                    aria-describedby={describedBy}
                                    spellCheck={false}
                                    className={`${area} min-h-32`}
                                    placeholder="#cloud-config…"
                                />
                            )}
                        </Field>
                    </div>
                </details>
            </div>

            <div className="flex flex-col gap-4 rounded-edge bg-paper-recessed p-4">
                <div className="flex flex-col gap-1.5">
                    <h2 className={labelText}>Radar will try, in order</h2>
                    {candidates.length > 0 ? (
                        <ol className="flex flex-col gap-1 font-mono text-sm text-ink">
                            {candidates.map((c, i) => (
                                <li key={c} className="flex flex-wrap gap-x-3">
                                    <span>
                                        {i + 1}. {formatCandidate(c)}
                                    </span>
                                    <span className="tabular-nums text-ink-faint">
                                        {prices[c] === undefined
                                            ? "price unknown"
                                            : `${formatEuro(prices[c])}/h`}
                                    </span>
                                </li>
                            ))}
                        </ol>
                    ) : (
                        <p className="font-sans text-sm text-ink-soft">
                            Add a target above.
                        </p>
                    )}
                    <p className="font-sans text-sm text-ink-soft">
                        Worst case: {count} server{count === 1 ? "" : "s"},{" "}
                        {hourly === null
                            ? "price unknown"
                            : `${formatEuro(hourly)} per hour`}
                        .
                    </p>
                </div>
                <label className="flex min-h-11 items-start gap-3 font-sans text-base text-ink">
                    <input
                        type="checkbox"
                        className="mt-1.5"
                        checked={confirmBilling}
                        onChange={(e) => setConfirmBilling(e.target.checked)}
                    />
                    <span>
                        I understand Radar will create up to {count} server
                        {count === 1 ? "" : "s"} in my Hetzner project, and
                        Hetzner bills each one for at least an hour.
                    </span>
                </label>
                <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
                    <button
                        type="submit"
                        value="live"
                        disabled={saving}
                        aria-describedby={error ? errorId : undefined}
                        className="min-h-11 rounded-edge bg-accent px-5 py-2 font-mono text-sm font-medium text-paper transition-colors hover:bg-accent-deep disabled:cursor-not-allowed disabled:opacity-50"
                    >
                        {saving ? "Saving…" : "Start snipe"}
                    </button>
                    <button
                        type="submit"
                        value="dry-run"
                        disabled={saving}
                        aria-describedby={dryRunHint}
                        className="min-h-11 font-mono text-sm text-ink-soft underline underline-offset-4 hover:text-accent disabled:opacity-50"
                    >
                        Start dry run instead
                    </button>
                </div>
                <p id={dryRunHint} className="font-sans text-sm text-ink-soft">
                    A dry run records when a target comes in stock and creates
                    nothing. You can go live later.
                </p>
                {error ? (
                    <p
                        id={errorId}
                        role="alert"
                        className="font-mono text-sm text-down"
                    >
                        <span aria-hidden="true">✕ </span>
                        {error}
                    </p>
                ) : null}
            </div>
        </form>
    );
}
