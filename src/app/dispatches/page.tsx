import type { Metadata } from "next";
import Link from "next/link";
import { formatObservedAt } from "@/lib/availability/read-model";
import { dispatchDate } from "@/lib/schema";
import {
    DispatchList,
    monthKey,
    monthLabel,
} from "../_components/dispatch-list";
import { PageFrame } from "../_components/page-frame";
import { PageGrid, PageHead, RailPanel } from "../_components/page-layout";
import { OlderDispatches } from "./_components/older-dispatches";
import {
    DISPATCH_INITIAL,
    DISPATCH_WINDOW_DAYS,
    getDispatchArchive,
} from "./archive";

// Keep in sync with POLL_INTERVAL_SECONDS in cadence.ts
export const revalidate = 300;

export const metadata: Metadata = {
    title: "All dispatches",
    description:
        "Full archive of Hetzner Cloud stock-out, restock, and rollout events observed by the radar.",
    alternates: { canonical: "/dispatches" },
};

export default async function DispatchesPage() {
    const { latestAt, events } = await getDispatchArchive();
    const observedAt = latestAt
        ? formatObservedAt(latestAt)
        : "awaiting first poll";
    const months = new Map<string, number>();
    for (const event of events) {
        const date = dispatchDate(event);
        if (date)
            months.set(monthKey(date), (months.get(monthKey(date)) ?? 0) + 1);
    }
    const shown = events.slice(0, DISPATCH_INITIAL);
    const lastShown = shown.at(-1);
    const monthCounts = Object.fromEntries(months);
    const ongoing = events.filter((e) => e.state === "ongoing-out").length;
    const restocks = events.filter(
        (e) => e.state === "resolved-restock",
    ).length;

    return (
        <PageFrame observedAt={observedAt}>
            <PageHead
                title="All dispatches"
                facts={[
                    {
                        label: "Ongoing sold out",
                        value: ongoing,
                        tone: ongoing > 0 ? "text-down" : "text-ink",
                    },
                    { label: "Restocks", value: restocks },
                    {
                        label: `Dispatches, ${DISPATCH_WINDOW_DAYS} days`,
                        value: events.length,
                    },
                ]}
            >
                <p>
                    Every notable stock-out, restock, and rollout event we have
                    on file. Each row is signed by the timestamp of its first
                    observation. Click a date to share a link to that dispatch.
                </p>
            </PageHead>
            <PageGrid
                rail={
                    <>
                        {months.size > 0 ? (
                            <RailPanel title="By month">
                                <ul className="flex flex-col">
                                    {[...months].map(([key, count], i) => (
                                        <li
                                            key={key}
                                            className={`flex items-baseline justify-between py-1.5 ${i > 0 ? "border-t border-hairline" : ""}`}
                                        >
                                            <a
                                                href={`#month-${key}`}
                                                className="text-ink-soft underline decoration-hairline-strong underline-offset-4 hover:text-accent"
                                            >
                                                {monthLabel(key)}
                                            </a>
                                            <span className="font-mono text-xs text-ink-soft">
                                                {count}
                                            </span>
                                        </li>
                                    ))}
                                </ul>
                            </RailPanel>
                        ) : null}
                        <RailPanel title="Follow the record">
                            <p>
                                Every dispatch goes to the Atom feed. Email
                                dispatches can be limited to the families and
                                datacentres you pick.
                            </p>
                            <div className="mt-1 flex flex-wrap gap-2">
                                <Link
                                    href="/#subscribe"
                                    className="inline-flex h-8 items-center bg-accent px-3 text-xs font-bold text-on-accent transition-colors hover:bg-accent-deep"
                                >
                                    Subscribe
                                </Link>
                                <a
                                    href="/feed.atom"
                                    className="inline-flex h-8 items-center border border-hairline-strong px-3 text-xs text-ink transition-colors hover:border-accent hover:text-accent"
                                >
                                    Atom feed
                                </a>
                            </div>
                        </RailPanel>
                    </>
                }
            >
                <DispatchList
                    events={shown}
                    groupByMonth
                    asAnchors
                    monthCounts={monthCounts}
                />
                {lastShown && events.length > shown.length ? (
                    <OlderDispatches
                        lastShown={lastShown}
                        shownIds={shown.map((e) => e.id)}
                        monthCounts={monthCounts}
                    />
                ) : null}
            </PageGrid>
        </PageFrame>
    );
}
