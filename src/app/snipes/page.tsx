import type { Metadata } from "next";
import { PageFrame } from "@/app/_components/page-frame";
import { SectionHeader } from "@/app/_components/section-header";
import { requireSession } from "@/lib/auth/session";
import { getObservedAtLabel } from "@/lib/availability/read-model";
import { MAX_ACTIVE_SNIPES } from "@/lib/snipes/config";
import { formatCandidate } from "@/lib/snipes/form";
import { listEvents, listSnipes } from "@/lib/snipes/snipes";
import { LIVE_STATUSES, STATUS_LABEL } from "@/lib/snipes/status";
import { AutoRefresh } from "./_components/auto-refresh";
import { SnipeActions } from "./_components/snipe-actions";

export const metadata: Metadata = {
    title: "Hosted snipes",
    robots: { index: false, follow: false },
};

const EVENT_LABEL: Record<string, string> = {
    sighting: "In stock",
    claim: "Created",
    lost_race: "Lost race",
    invalid: "Invalid",
    fulfilled: "Fulfilled",
    fatal: "Stopped",
    paused: "Paused",
};

export default async function SnipesPage() {
    const { user } = await requireSession("/snipes");
    const snipes = await listSnipes(user.id);
    const events = await listEvents(snipes.map((s) => s.id));
    const live = snipes.some((s) => LIVE_STATUSES.includes(s.status));

    return (
        <PageFrame observedAt={await getObservedAtLabel()}>
            {live ? <AutoRefresh seconds={5} /> : null}
            <section className="flex flex-col gap-8 pt-10">
                <SectionHeader
                    as="h1"
                    kicker="Hosted snipe"
                    title="Your snipes"
                    blurb={`Radar watches Hetzner every 5 seconds for these. Up to ${MAX_ACTIVE_SNIPES} active at a time.`}
                />
                <div className="flex flex-wrap items-center gap-x-6 gap-y-3 font-mono text-sm">
                    <a
                        href="/snipes/new"
                        className="inline-flex min-h-11 items-center rounded-edge bg-accent px-5 py-2 font-medium text-paper hover:bg-accent-deep"
                    >
                        New snipe
                    </a>
                    <span className="flex flex-wrap gap-x-6">
                        <a
                            href="/account/connections"
                            className="inline-flex min-h-11 items-center text-ink-soft underline underline-offset-4 hover:text-accent"
                        >
                            Hetzner connections
                        </a>
                        <a
                            href="/account"
                            className="inline-flex min-h-11 items-center text-ink-soft underline underline-offset-4 hover:text-accent"
                        >
                            Account
                        </a>
                    </span>
                </div>
                {snipes.length === 0 ? (
                    <p className="font-sans text-base text-ink-soft">
                        No snipes yet. Pick a sold-out server on the radar and
                        choose “Snipe this”, or start one from scratch.
                    </p>
                ) : (
                    <ul className="flex flex-col divide-y divide-hairline border-y border-hairline">
                        {snipes.map((snipe) => {
                            const target =
                                (snipe.config.target as string[]) ?? [];
                            const mine = events
                                .filter((e) => e.snipeId === snipe.id)
                                .slice(0, 8);
                            return (
                                <li
                                    key={snipe.id}
                                    className="flex flex-col gap-3 py-6"
                                >
                                    <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
                                        <h2 className="font-mono text-base font-medium text-ink">
                                            {snipe.name}
                                        </h2>
                                        <span
                                            className={`font-mono text-xs uppercase tracking-[0.12em] ${snipe.status === "invalid" || snipe.status === "paused" ? "text-down" : "text-accent"}`}
                                        >
                                            {STATUS_LABEL[snipe.status]}
                                            {snipe.dryRun ? " · dry run" : ""}
                                        </span>
                                        <span className="font-mono text-xs text-ink-soft">
                                            {snipe.count} × on{" "}
                                            {snipe.connectionName}
                                        </span>
                                    </div>
                                    {snipe.statusReason ? (
                                        <p className="whitespace-pre-line font-mono text-sm text-down">
                                            {snipe.statusReason}
                                        </p>
                                    ) : null}
                                    <ol className="flex flex-wrap gap-x-4 gap-y-1 font-mono text-xs text-ink-soft">
                                        {target.map((c, i) => (
                                            <li key={c}>
                                                {i + 1}. {formatCandidate(c)}
                                            </li>
                                        ))}
                                    </ol>
                                    {mine.length > 0 ? (
                                        <ul className="flex flex-col gap-1 font-mono text-xs text-ink-soft">
                                            {mine.map((e) => (
                                                <li
                                                    key={e.id}
                                                    className="grid grid-cols-[auto_1fr] gap-x-3"
                                                >
                                                    <time
                                                        dateTime={e.at}
                                                        className="tabular-nums text-ink-faint"
                                                    >
                                                        {e.at
                                                            .slice(0, 19)
                                                            .replace("T", " ")}
                                                        Z
                                                    </time>
                                                    <span className="flex flex-wrap gap-x-3">
                                                        <span className="text-ink">
                                                            {EVENT_LABEL[
                                                                e.kind
                                                            ] ?? e.kind}
                                                        </span>
                                                        {e.candidate ? (
                                                            <span>
                                                                {formatCandidate(
                                                                    e.candidate,
                                                                )}
                                                            </span>
                                                        ) : null}
                                                        {e.serverName ? (
                                                            <span translate="no">
                                                                {e.serverName}
                                                                {e.serverId
                                                                    ? ` (#${e.serverId})`
                                                                    : ""}
                                                            </span>
                                                        ) : null}
                                                        {e.detail ? (
                                                            <span>
                                                                {e.detail}
                                                            </span>
                                                        ) : null}
                                                    </span>
                                                </li>
                                            ))}
                                        </ul>
                                    ) : null}
                                    <SnipeActions
                                        id={snipe.id}
                                        name={snipe.name}
                                        status={snipe.status}
                                        dryRun={snipe.dryRun}
                                    />
                                </li>
                            );
                        })}
                    </ul>
                )}
            </section>
        </PageFrame>
    );
}
