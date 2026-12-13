"use client";

import { useRouter } from "next/navigation";
import posthog from "posthog-js";
import { type FormEvent, useId, useState } from "react";
import { PageGrid, RailPlate } from "@/app/_components/page-layout";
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
const area = `${input} min-h-20 resize-y pt-1`;
const labelText = "text-sm font-medium text-ink";
const specRow =
    "grid gap-1.5 border-b border-hairline py-3.5 sm:grid-cols-[180px_1fr] sm:gap-x-6";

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
        <div className={specRow}>
            <label htmlFor={id} className={`${labelText} sm:pt-1.5`}>
                {label}
            </label>
            <div className="flex min-w-0 flex-col gap-1.5">
                {children({ id, describedBy: hint ? hintId : undefined })}
                {hint ? (
                    <p id={hintId} className="text-xs text-ink-faint">
                        {hint}
                    </p>
                ) : null}
            </div>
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
    const [dryRun, setDryRun] = useState(false);
    const [confirmBilling, setConfirmBilling] = useState(false);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const errorId = useId();

    const candidates = parseList(target.toLowerCase());
    const hourly = worstCaseHourly(prices, candidates, count);

    async function onSubmit(e: FormEvent<HTMLFormElement>) {
        e.preventDefault();
        setError(null);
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
        }).catch(() => null);
        if (!res) {
            setSaving(false);
            setError(
                "Could not reach Radar. Check your connection and try again.",
            );
            return;
        }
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
    const summary = (
        <RailPlate title="This snipe">
            {candidates.length > 0 ? (
                <ol className="flex flex-col gap-1 font-mono text-sm font-semibold text-ink">
                    {candidates.map((c, i) => (
                        <li key={c} className="flex justify-between gap-4">
                            <span>
                                {i + 1}. {formatCandidate(c)}
                            </span>
                            <span className="font-normal text-ink-soft">
                                {prices[c] === undefined
                                    ? "price unknown"
                                    : `${formatEuro(prices[c])}/h`}
                            </span>
                        </li>
                    ))}
                </ol>
            ) : (
                <p>Add targets to see them here, best first.</p>
            )}
            <p className="flex justify-between gap-4 border-t border-hairline-strong pt-2 font-medium text-ink">
                <span>Most per hour</span>
                <span className="font-mono font-semibold">
                    {candidates.length === 0
                        ? "—"
                        : hourly === null
                          ? "unknown"
                          : formatEuro(hourly)}
                </span>
            </p>
            <p className="text-xs text-ink-faint">
                {dryRun
                    ? "Dry run: records when a target comes in stock, creates nothing."
                    : "Live: creates billed servers. Tick Dry run to only record."}
            </p>
        </RailPlate>
    );
    return (
        <PageGrid narrow rail={summary}>
            <form onSubmit={onSubmit} className="flex flex-col" noValidate>
                <div className="flex flex-col">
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
                    <Field
                        label="Targets, best first"
                        hint="One type@datacentre per line or comma, e.g. cx23@fsn1. Radar takes the best one in stock."
                    >
                        {({ id, describedBy }) => (
                            <>
                                <textarea
                                    id={id}
                                    value={target}
                                    onChange={(e) => setTarget(e.target.value)}
                                    aria-describedby={describedBy}
                                    spellCheck={false}
                                    className={area}
                                    placeholder="cx23@fsn1…"
                                />
                            </>
                        )}
                    </Field>
                    {field(
                        "Snipe name",
                        name,
                        setName,
                        "Lowercase letters, digits and -.",
                    )}
                    <Field label={`Servers (max ${maxCount})`}>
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
                                className={`${input} w-24`}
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
                    <details className="group">
                        <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 border-b border-hairline py-3.5 text-sm text-ink-soft hover:text-accent [&::-webkit-details-marker]:hidden">
                            <svg
                                aria-hidden="true"
                                viewBox="0 0 8 8"
                                className="size-2 shrink-0 transition-transform group-open:rotate-90"
                            >
                                <path
                                    d="M2 1l4 3-4 3"
                                    fill="none"
                                    stroke="currentColor"
                                    strokeWidth="1.5"
                                />
                            </svg>
                            Server options: name template, firewalls, networks,
                            labels, cloud-init
                        </summary>
                        <div className="flex flex-col">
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
                            <Field
                                label="Labels"
                                hint="key=value, one per line."
                            >
                                {({ id, describedBy }) => (
                                    <textarea
                                        id={id}
                                        value={labels}
                                        onChange={(e) =>
                                            setLabels(e.target.value)
                                        }
                                        aria-describedby={describedBy}
                                        spellCheck={false}
                                        className={area}
                                    />
                                )}
                            </Field>
                            <fieldset className={specRow}>
                                <legend
                                    className={`${labelText} float-left sm:pt-2.5`}
                                >
                                    Public network
                                </legend>
                                <div className="flex flex-wrap gap-x-6 sm:col-start-2">
                                    <label className="flex min-h-11 items-center gap-2 font-mono text-sm font-semibold text-ink">
                                        <input
                                            type="checkbox"
                                            className="size-3.5 shrink-0 accent-accent"
                                            checked={ipv4}
                                            onChange={(e) =>
                                                setIpv4(e.target.checked)
                                            }
                                        />
                                        IPv4
                                    </label>
                                    <label className="flex min-h-11 items-center gap-2 font-mono text-sm font-semibold text-ink">
                                        <input
                                            type="checkbox"
                                            className="size-3.5 shrink-0 accent-accent"
                                            checked={ipv6}
                                            onChange={(e) =>
                                                setIpv6(e.target.checked)
                                            }
                                        />
                                        IPv6
                                    </label>
                                </div>
                            </fieldset>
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

                <div className="flex flex-col gap-4 pt-6">
                    <div className="flex flex-col gap-2">
                        <label className="flex min-h-11 items-start gap-3 text-sm text-ink">
                            <input
                                type="checkbox"
                                className="mt-1.5 size-3.5 shrink-0 accent-accent"
                                checked={dryRun}
                                onChange={(e) => setDryRun(e.target.checked)}
                            />
                            <span>
                                Dry run: record when a target comes in stock,
                                but create nothing.
                            </span>
                        </label>
                        {dryRun ? null : (
                            <label className="flex min-h-11 items-start gap-3 text-sm text-ink">
                                <input
                                    type="checkbox"
                                    className="mt-1.5 size-3.5 shrink-0 accent-accent"
                                    checked={confirmBilling}
                                    onChange={(e) =>
                                        setConfirmBilling(e.target.checked)
                                    }
                                />
                                <span>
                                    I understand Radar will create up to {count}{" "}
                                    server{count === 1 ? "" : "s"} in my Hetzner
                                    project, and Hetzner bills each one for at
                                    least an hour
                                    {hourly === null
                                        ? " (price unknown for these targets)"
                                        : `: up to ${formatEuro(hourly)} per hour in total`}
                                    .
                                </span>
                            </label>
                        )}
                    </div>
                    <div>
                        <button
                            type="submit"
                            disabled={saving}
                            aria-describedby={error ? errorId : undefined}
                            className="min-h-10 bg-accent px-4 text-sm font-bold text-on-accent transition-colors hover:bg-accent-deep disabled:cursor-not-allowed disabled:opacity-50"
                        >
                            {saving
                                ? "Saving…"
                                : dryRun
                                  ? "Start dry run"
                                  : "Start snipe"}
                        </button>
                    </div>
                    {error ? (
                        <p
                            id={errorId}
                            role="alert"
                            className="text-sm text-down"
                        >
                            <span aria-hidden="true">✕ </span>
                            {error}
                        </p>
                    ) : null}
                </div>
            </form>
        </PageGrid>
    );
}
