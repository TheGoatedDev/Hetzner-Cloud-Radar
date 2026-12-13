// biome-ignore-all lint/a11y/noRedundantRoles: the table turns display:block below sm, which drops native table roles in some browsers.
// biome-ignore-all lint/a11y/useSemanticElements: these are the semantic elements; the roles restore what display:block removes.
import type { Metadata } from "next";
import { PageFrame } from "@/app/_components/page-frame";
import {
    PageGrid,
    PageHead,
    RailPanel,
    RailPlate,
} from "@/app/_components/page-layout";
import { PostHogIdentify } from "@/app/_components/posthog-identify";
import { requireSession } from "@/lib/auth/session";
import { getObservedAtLabel } from "@/lib/availability/read-model";
import { listConnections } from "@/lib/connections/connections";
import { ACTIVE_STATUSES, MAX_ACTIVE_SNIPES } from "@/lib/snipes/config";
import { formatCandidate } from "@/lib/snipes/form";
import { listEvents, listSnipes } from "@/lib/snipes/snipes";
import {
    LIVE_STATUSES,
    type SnipeGroup,
    STATUS_GLYPH,
    STATUS_LABEL,
    snipeGroup,
} from "@/lib/snipes/status";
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

const GROUP_ORDER: Record<SnipeGroup, number> = {
    attention: 0,
    running: 1,
    done: 2,
};

type Snipe = Awaited<ReturnType<typeof listSnipes>>[number];
type Event = Awaited<ReturnType<typeof listEvents>>[number];

const squash = (text: string) => text.replace(/\s+/g, " ").trim();

function statusTone(snipe: Snipe) {
    const group = snipeGroup(snipe.status);
    if (group === "attention") return "text-down";
    if (group === "done") return "text-ink-soft";
    // Copper is for actions only, so a live snipe reads as ink.
    return snipe.dryRun ? "text-ink-soft" : "text-ink";
}

function EventLine({ event, reason }: { event: Event; reason: string | null }) {
    return (
        <span className="flex flex-wrap gap-x-2">
            <time dateTime={event.at} className="tabular-nums text-ink-faint">
                {event.at.slice(5, 16).replace("T", " ")}Z
            </time>
            <span className="text-ink">
                {EVENT_LABEL[event.kind] ?? event.kind}
            </span>
            {event.candidate ? (
                <span>{formatCandidate(event.candidate)}</span>
            ) : null}
            {event.serverName ? (
                <span translate="no">
                    {event.serverName}
                    {event.serverId ? ` (#${event.serverId})` : ""}
                </span>
            ) : null}
            {/* The current reason already shows in the row. */}
            {event.detail && squash(event.detail) !== reason ? (
                <span>{event.detail}</span>
            ) : null}
        </span>
    );
}

// Cells stack into a card-less list below sm; explicit roles keep table
// semantics once display:block strips them.
const cell = "py-3 pr-4 align-top max-sm:block max-sm:py-0.5 max-sm:pr-0";
const head = "pb-2 pr-4 text-left text-xs font-normal text-ink-faint";

function SnipeRow({ snipe, events }: { snipe: Snipe; events: Event[] }) {
    const target = (snipe.config.target as string[]) ?? [];
    const group = snipeGroup(snipe.status);
    const running = group === "running";
    const reason = snipe.statusReason ? squash(snipe.statusReason) : null;
    const [latest, ...older] = events;
    return (
        <tr
            role="row"
            className="border-b border-hairline max-sm:block max-sm:py-4"
        >
            <td role="cell" className={cell}>
                <span
                    className={`block font-bold ${group === "done" ? "text-ink-soft" : "text-ink"}`}
                >
                    {snipe.name}
                </span>
                <span className="whitespace-nowrap text-xs text-ink-soft">
                    {snipe.count} × on {snipe.connectionName}
                </span>
            </td>
            <td
                role="cell"
                className={`${cell} whitespace-nowrap font-medium ${statusTone(snipe)}`}
            >
                <span aria-hidden="true" className="glyph">
                    {running && snipe.dryRun
                        ? "◐"
                        : STATUS_GLYPH[snipe.status]}{" "}
                </span>
                {running && snipe.dryRun
                    ? "Dry run"
                    : STATUS_LABEL[snipe.status]}
            </td>
            <td
                role="cell"
                className={`${cell} font-mono font-semibold ${group === "done" ? "text-ink-soft" : "text-ink"}`}
            >
                <ol className="flex flex-col max-sm:flex-row max-sm:flex-wrap max-sm:gap-x-3">
                    {target.map((c, i) => (
                        <li key={c} className="whitespace-nowrap">
                            {i + 1}. {formatCandidate(c)}
                        </li>
                    ))}
                </ol>
            </td>
            <td
                role="cell"
                className={`${cell} font-mono text-xs text-ink-soft`}
            >
                {snipe.statusReason ? (
                    <p className="whitespace-pre-line font-sans text-sm text-down">
                        {snipe.statusReason}
                    </p>
                ) : null}
                {latest ? (
                    older.length > 0 ? (
                        <details className="group">
                            <summary className="cursor-pointer list-none hover:text-accent [&::-webkit-details-marker]:hidden">
                                <EventLine event={latest} reason={reason} />
                                <span className="text-ink-faint underline underline-offset-4">
                                    <svg
                                        aria-hidden="true"
                                        viewBox="0 0 8 8"
                                        className="mr-1.5 inline-block size-2 transition-transform group-open:rotate-90"
                                    >
                                        <path
                                            d="M2 1l4 3-4 3"
                                            fill="none"
                                            stroke="currentColor"
                                            strokeWidth="1.5"
                                        />
                                    </svg>
                                    {older.length} earlier
                                </span>
                            </summary>
                            <ul className="mt-1 flex flex-col gap-0.5">
                                {older.map((e) => (
                                    <li key={e.id}>
                                        <EventLine event={e} reason={reason} />
                                    </li>
                                ))}
                            </ul>
                        </details>
                    ) : (
                        <EventLine event={latest} reason={reason} />
                    )
                ) : snipe.statusReason ? null : (
                    <span className="font-sans text-ink-faint">
                        No events yet
                    </span>
                )}
            </td>
            <td role="cell" className={`${cell} max-sm:pt-2`}>
                <SnipeActions
                    id={snipe.id}
                    name={snipe.name}
                    status={snipe.status}
                    dryRun={snipe.dryRun}
                />
            </td>
        </tr>
    );
}

export default async function SnipesPage() {
    const { user } = await requireSession("/snipes");
    const snipes = (await listSnipes(user.id)).sort(
        (a, b) =>
            GROUP_ORDER[snipeGroup(a.status)] -
            GROUP_ORDER[snipeGroup(b.status)],
    );
    const events = await listEvents(snipes.map((s) => s.id));
    const live = snipes.some((s) => LIVE_STATUSES.includes(s.status));

    const connections = await listConnections(user.id);
    const active = snipes.filter((s) =>
        (ACTIVE_STATUSES as readonly string[]).includes(s.status),
    ).length;
    const needYou = snipes.filter(
        (s) => snipeGroup(s.status) === "attention",
    ).length;
    const fulfilled = snipes.filter((s) => s.status === "fulfilled").length;
    const guidance =
        "Pick a sold-out server on the radar and choose “Snipe this”, or start one from scratch.";

    return (
        <PageFrame observedAt={await getObservedAtLabel()}>
            <PostHogIdentify id={user.id} email={user.email} />
            {live ? <AutoRefresh seconds={5} /> : null}
            <PageHead
                title="Your snipes"
                facts={[
                    {
                        label: "Active",
                        value: (
                            <>
                                {active}
                                <span className="text-sm text-ink-soft">
                                    {" "}
                                    / {MAX_ACTIVE_SNIPES}
                                </span>
                            </>
                        ),
                    },
                    {
                        label: "Need you",
                        value: needYou,
                        tone: needYou > 0 ? "text-down" : "text-ink",
                    },
                    { label: "Fulfilled", value: fulfilled },
                ]}
            >
                Radar watches Hetzner every 5 seconds for these. Up to{" "}
                {MAX_ACTIVE_SNIPES} active at a time.
            </PageHead>
            <PageGrid
                rail={
                    <>
                        <RailPlate title="New snipe">
                            <p>{guidance}</p>
                            <a
                                href="/snipes/new"
                                className="inline-flex min-h-10 items-center self-start bg-accent px-4 text-sm font-bold text-on-accent transition-colors hover:bg-accent-deep"
                            >
                                New snipe
                            </a>
                        </RailPlate>
                        <RailPanel title="Connections">
                            {connections.length > 0 ? (
                                <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1">
                                    {connections.map((c) => (
                                        <div key={c.id} className="contents">
                                            <dt className="text-ink">
                                                {c.name}
                                            </dt>
                                            <dd className="font-mono text-xs leading-5 text-ink-soft">
                                                {c.purgedAt ? (
                                                    <span className="font-sans text-down">
                                                        Token deleted
                                                    </span>
                                                ) : (
                                                    <>token …{c.tokenHint}</>
                                                )}
                                            </dd>
                                        </div>
                                    ))}
                                </dl>
                            ) : (
                                <p>No connections yet.</p>
                            )}
                            <p className="flex flex-wrap gap-x-4">
                                <a
                                    href="/account/connections"
                                    className="inline-flex min-h-6 items-center text-ink underline underline-offset-4 hover:text-accent"
                                >
                                    Hetzner connections
                                </a>
                                <a
                                    href="/account"
                                    className="inline-flex min-h-6 items-center text-ink underline underline-offset-4 hover:text-accent"
                                >
                                    Account
                                </a>
                            </p>
                        </RailPanel>
                    </>
                }
            >
                {snipes.length === 0 ? (
                    <p className="text-base text-ink-soft">
                        No snipes yet. {guidance}
                    </p>
                ) : (
                    <table
                        role="table"
                        className="w-full border-collapse text-sm max-sm:block"
                    >
                        <caption className="sr-only">
                            Your snipes, those that need you first
                        </caption>
                        <thead className="border-b border-hairline-strong max-sm:sr-only">
                            <tr>
                                <th scope="col" className={head}>
                                    Snipe
                                </th>
                                <th scope="col" className={head}>
                                    Status
                                </th>
                                <th scope="col" className={head}>
                                    Targets
                                </th>
                                <th scope="col" className={head}>
                                    Last event
                                </th>
                                <th scope="col" className={head}>
                                    <span className="sr-only">Actions</span>
                                </th>
                            </tr>
                        </thead>
                        <tbody role="rowgroup" className="max-sm:block">
                            {snipes.map((snipe) => (
                                <SnipeRow
                                    key={snipe.id}
                                    snipe={snipe}
                                    events={events
                                        .filter((e) => e.snipeId === snipe.id)
                                        .slice(0, 8)}
                                />
                            ))}
                        </tbody>
                    </table>
                )}
            </PageGrid>
        </PageFrame>
    );
}
