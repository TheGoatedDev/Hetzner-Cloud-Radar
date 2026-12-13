import type { Metadata } from "next";
import type { ReactNode } from "react";
import { POLL_CADENCE } from "@/lib/availability/cadence";
import { getObservedAtLabel } from "@/lib/availability/read-model";
import { STOCK, type Stock } from "@/lib/schema";
import { PageFrame } from "../_components/page-frame";
import { PageGrid, PageHead, RailPanel } from "../_components/page-layout";

// Keep in sync with POLL_INTERVAL_SECONDS in cadence.ts
export const revalidate = 1200;

export const metadata: Metadata = {
    title: "Methodology",
    description:
        "How Hetzner Cloud Radar observes Hetzner Cloud server-type availability per region.",
    alternates: { canonical: "/methodology" },
};

const PROSE = "max-w-[66ch] text-base leading-[1.6] text-ink-soft";

const STATE_ROWS = [
    {
        state: "available",
        meaning:
            "The server type can be created in this region right now, and has stayed steady all day.",
        api: "Listed in datacentre.server_types.available, no flicker today.",
    },
    {
        state: "limited",
        meaning:
            "The server type has flickered between available and sold out at least once today. Currently up or down doesn't matter; the signal is instability.",
        api: "Derived from poll history. The day boundary resets at 00:00 UTC.",
    },
    {
        state: "sold-out",
        meaning:
            "The server type cannot be created in this region right now. Existing servers are unaffected.",
        api: "Listed in datacentre.server_types.supported but absent from .available.",
    },
    {
        state: "not-offered",
        meaning:
            "The server type is not sold in this region at all. Distinct from sold out.",
        api: "Absent from datacentre.server_types.supported.",
    },
] satisfies { state: Stock; meaning: string; api: string }[];

const SECTIONS = [
    ["poll", "What we poll"],
    ["states", "The four cell states"],
    ["cadence", "Cadence and freshness"],
    ["dispatch", "What counts as a dispatch"],
    ["snipes", "Hosted snipes and your token"],
    ["independence", "Independence"],
] as const;

type SectionId = (typeof SECTIONS)[number][0];

function CopyBlock({ id, children }: { id: SectionId; children: ReactNode }) {
    const title = SECTIONS.find(([key]) => key === id)?.[1];
    return (
        <section
            id={id}
            aria-labelledby={`${id}-title`}
            className="flex flex-col gap-3 pt-10 first:pt-0"
        >
            <h2
                id={`${id}-title`}
                className="text-xl font-bold tracking-tight text-pretty text-ink"
            >
                {title}
            </h2>
            {children}
        </section>
    );
}

export default async function MethodologyPage() {
    const observedAt = await getObservedAtLabel();
    return (
        <PageFrame observedAt={observedAt}>
            <PageHead title="Methodology">
                <p>
                    Hetzner Cloud Radar is an independent observer. It polls the
                    public Hetzner Cloud API on a fixed cadence, normalises the
                    response into four states, and publishes the result. Nothing
                    is inferred where data is missing; nothing is hidden where
                    it is.
                </p>
            </PageHead>
            <PageGrid
                narrow
                rail={
                    <div className="flex flex-col gap-4 lg:sticky lg:top-6">
                        <RailPanel title="On this page">
                            <nav aria-label="On this page">
                                <ul className="flex flex-col">
                                    {SECTIONS.map(([id, title], i) => (
                                        <li
                                            key={id}
                                            className={
                                                i > 0
                                                    ? "border-t border-hairline"
                                                    : ""
                                            }
                                        >
                                            <a
                                                href={`#${id}`}
                                                className="flex min-h-8 items-center text-ink-soft hover:text-accent"
                                            >
                                                {title}
                                            </a>
                                        </li>
                                    ))}
                                </ul>
                            </nav>
                        </RailPanel>
                        <RailPanel title="Last poll">
                            <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5">
                                <dt className="text-xs">Observed</dt>
                                <dd className="font-mono text-ink">
                                    {observedAt}
                                </dd>
                                <dt className="text-xs">Cadence</dt>
                                <dd className="font-mono text-ink">
                                    {POLL_CADENCE}
                                </dd>
                                <dt className="text-xs">Source</dt>
                                <dd className="font-mono text-ink">
                                    /v1/datacenters
                                </dd>
                            </dl>
                        </RailPanel>
                    </div>
                }
            >
                <CopyBlock id="poll">
                    <p className={PROSE}>
                        Every {POLL_CADENCE}, the radar requests{" "}
                        <a
                            href="https://docs.hetzner.cloud/reference/cloud#tag/datacenters"
                            className="font-mono text-ink underline-offset-4 hover:text-accent hover:underline"
                        >
                            GET /v1/datacenters
                        </a>{" "}
                        from the public Hetzner Cloud API. The endpoint returns
                        each datacentre with three lists per server type:{" "}
                        <span className="font-mono text-ink">supported</span>,{" "}
                        <span className="font-mono text-ink">available</span>,
                        and{" "}
                        <span className="font-mono text-ink">
                            available_for_migration
                        </span>
                        . The radar only uses the first two.
                    </p>
                </CopyBlock>

                <CopyBlock id="states">
                    <p className={PROSE}>
                        Each cell on the matrix collapses the API response into
                        one of four states. The Hetzner API itself only exposes
                        binary purchase availability, so &ldquo;limited&rdquo;
                        is derived from poll history.
                    </p>

                    <dl className="mt-1 flex flex-col border-t border-hairline-strong">
                        {STATE_ROWS.map((row) => (
                            <div
                                key={row.state}
                                className="grid grid-cols-[40px_1fr] items-start gap-x-4 gap-y-1 border-b border-hairline py-3.5 sm:grid-cols-[40px_120px_1fr]"
                            >
                                <span
                                    aria-hidden
                                    className={`glyph grid h-6 w-10 place-items-center border-b ${STOCK[row.state].textClass} ${
                                        row.state === "sold-out"
                                            ? "border-down-edge bg-down-fill"
                                            : "border-hairline"
                                    }`}
                                >
                                    {STOCK[row.state].glyph}
                                </span>
                                <dt
                                    className={`pt-0.5 text-sm font-bold ${
                                        row.state === "available"
                                            ? "text-ink"
                                            : STOCK[row.state].textClass
                                    }`}
                                >
                                    {STOCK[row.state].label}
                                </dt>
                                <dd className="col-start-2 flex flex-col gap-1 sm:col-start-3">
                                    <p className="text-[0.9375rem] leading-[1.55] text-ink">
                                        {row.meaning}
                                    </p>
                                    <p className="font-mono text-xs leading-normal text-ink-faint">
                                        {row.api}
                                    </p>
                                </dd>
                            </div>
                        ))}
                    </dl>
                </CopyBlock>

                <CopyBlock id="cadence">
                    <p className={PROSE}>
                        Polls run every {POLL_CADENCE} from a single observation
                        point. A poll is considered successful only when the API
                        responds with a full datacentre list and no rate-limit
                        errors. Failed polls are recorded but never used to
                        decide cell state, so a transient outage on the radar
                        side never reads as a stock-out on yours.
                    </p>
                    <p className={PROSE}>
                        The masthead timestamp on every page is the time of the
                        most recent successful poll. If you ever see it stale by
                        more than a few minutes, the radar is the one having a
                        bad day.
                    </p>
                </CopyBlock>

                <CopyBlock id="dispatch">
                    <p className={PROSE}>
                        A dispatch is filed when a cell transitions in a way
                        that matters:
                    </p>
                    <ul className="flex flex-col gap-1.5 pl-5 max-w-[66ch] text-base leading-[1.6] text-ink-soft list-disc marker:text-ink-faint">
                        <li>
                            <strong className="font-bold text-ink">
                                Sold out:
                            </strong>{" "}
                            a previously available cell becomes unavailable, and
                            is still unavailable at publication time.
                        </li>
                        <li>
                            <strong className="font-bold text-ink">
                                Restocked:
                            </strong>{" "}
                            a previously sold-out cell becomes available again.
                        </li>
                        <li>
                            <strong className="font-bold text-ink">
                                Rollout:
                            </strong>{" "}
                            a previously not-offered cell becomes available,
                            indicating new regional capacity.
                        </li>
                    </ul>
                    <p className={PROSE}>
                        Brief flickers within a single day raise a cell to{" "}
                        <span className="font-mono text-ink">limited</span> on
                        the matrix but do not generate a separate dispatch.
                    </p>
                </CopyBlock>

                <CopyBlock id="snipes">
                    <p className={PROSE}>
                        A Hosted snipe needs a Read &amp; Write API token for
                        one of your Hetzner projects. Radar checks the token
                        works, then encrypts it with a key only the snipe worker
                        holds. The website cannot read it back, and Radar never
                        shows it again. Cloud-init you add is encrypted the same
                        way.
                    </p>
                    <p className={PROSE}>
                        The worker uses your token only to check your snipe and
                        to create the servers you asked for. Radar deletes the
                        token after 7 days with no active snipe, and when you
                        delete the connection or your account. Use a project
                        that exists only for sniping, and delete the token in
                        the Hetzner Console when you are done.
                    </p>
                </CopyBlock>

                <CopyBlock id="independence">
                    <p className={PROSE}>
                        Hetzner Cloud Radar is not affiliated with Hetzner
                        Online GmbH. The radar reads only the public API. It
                        does not represent Hetzner, does not speak on their
                        behalf, and does not coordinate on incident
                        communication. When the radar disagrees with an official
                        statement, the radar reports what it observed and lets
                        the reader decide.
                    </p>
                </CopyBlock>
            </PageGrid>
        </PageFrame>
    );
}
