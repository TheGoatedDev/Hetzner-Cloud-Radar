import Link from "next/link";
import { dispatchDate, STOCK, type Stock, type StockEvent } from "@/lib/schema";

const TAG_FOR: Record<StockEvent["state"], { stock: Stock; label: string }> = {
    "ongoing-out": { stock: "sold-out", label: "Sold out" },
    "resolved-restock": { stock: "available", label: "Restocked" },
    "ongoing-rollout": { stock: "available", label: "Newly offered" },
};

/** "Sold out · ongoing 1m", "Restocked · after 6h 20m", "Newly offered". */
function tagText(event: StockEvent): string {
    const { label } = TAG_FOR[event.state];
    if (event.state === "ongoing-rollout") return label;
    const detail = event.durationLabel
        .replace("ongoing · ", "ongoing ")
        .replace(/ sold out$/, "");
    return detail === "restocked" ? label : `${label} · ${detail}`;
}

/** Sets the server and datacentre codes in the title in mono; the server code links to its page. */
function Title({ event }: { event: StockEvent }) {
    const dc = event.scope.split(" / ").at(-1);
    return event.title.split(/(\s+)/).map((word, i) => {
        const key = `${i}-${word}`;
        if (word === event.serverTypeCode)
            return (
                <Link
                    key={key}
                    href={`/servers/${word.toLowerCase()}`}
                    className="font-mono font-semibold underline decoration-hairline-strong underline-offset-4 hover:text-accent"
                >
                    {word}
                </Link>
            );
        if (word === dc)
            return (
                <span key={key} className="font-mono font-semibold">
                    {word}
                </span>
            );
        return word;
    });
}

function DispatchRow({
    event,
    topBorder,
    asAnchor = false,
    titleAs: TitleTag = "h3",
}: {
    event: StockEvent;
    topBorder: boolean;
    asAnchor?: boolean;
    titleAs?: "h3" | "h4";
}) {
    const tag = TAG_FOR[event.state];
    const stamp = "font-mono text-xs text-ink";
    const started = asAnchor ? (
        <a
            href={`#${event.id}`}
            className={`${stamp} underline-offset-4 hover:text-accent hover:underline`}
        >
            {event.startedAt}
        </a>
    ) : (
        <span className={stamp}>{event.startedAt}</span>
    );

    return (
        <li
            id={asAnchor ? event.id : undefined}
            className={`grid grid-cols-1 gap-2 py-4 sm:grid-cols-[200px_1fr] sm:gap-6 ${
                topBorder ? "border-t border-hairline" : ""
            }`}
        >
            <div className="flex min-w-0 flex-col gap-1">
                {started}
                <span
                    className={`inline-flex items-baseline gap-1.5 text-xs font-medium ${
                        tag.stock === "sold-out" ? "text-down" : "text-ink"
                    }`}
                >
                    <span
                        aria-hidden
                        className="glyph inline-block leading-none"
                    >
                        {STOCK[tag.stock].glyph}
                    </span>
                    <span>{tagText(event)}</span>
                </span>
            </div>
            <div className="flex min-w-0 flex-col gap-1">
                <TitleTag className="break-words text-base font-bold leading-snug text-pretty text-ink">
                    <Title event={event} />
                </TitleTag>
                <p className="max-w-[68ch] break-words text-sm leading-[1.55] text-ink-soft">
                    {event.body}
                </p>
            </div>
        </li>
    );
}

export function monthKey(date: Date): string {
    return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}`;
}

export function monthLabel(key: string): string {
    const [year, month] = key.split("-").map(Number);
    if (!year || !month) return key;
    const d = new Date(Date.UTC(year, month - 1, 1));
    return d.toLocaleString("en-US", {
        month: "long",
        year: "numeric",
        timeZone: "UTC",
    });
}

/**
 * The unshown events that come after `last` in `all` (newest first). When
 * `last` has dropped out of `all` (the two lists were cached at different
 * polls), falls back to everything not newer than it, so the joined list has
 * no gap. `shown` keeps rows from repeating either way.
 */
export function eventsAfter(
    all: StockEvent[],
    last: StockEvent,
    shown: ReadonlySet<string>,
): StockEvent[] {
    const i = all.findIndex((e) => e.id === last.id);
    if (i >= 0) return all.slice(i + 1).filter((e) => !shown.has(e.id));
    const cutoff = dispatchDate(last);
    if (!cutoff) return [];
    return all.filter((e) => {
        const date = dispatchDate(e);
        return date !== null && date <= cutoff && !shown.has(e.id);
    });
}

export function DispatchList({
    events,
    groupByMonth = false,
    emptyMessage = "The wire has been quiet. No dispatches filed.",
    asAnchors = false,
    monthCounts,
    continuesMonth,
}: {
    events: StockEvent[];
    groupByMonth?: boolean;
    emptyMessage?: string;
    asAnchors?: boolean;
    /** Per-month totals for the headers, when `events` is only part of the list. */
    monthCounts?: Record<string, number>;
    /** Month whose header a list above already shows: its rows continue without one. */
    continuesMonth?: string;
}) {
    if (events.length === 0) {
        return (
            <p className="font-sans text-base leading-[1.6] text-ink-soft">
                {emptyMessage}
            </p>
        );
    }

    if (!groupByMonth) {
        return (
            <ol className="flex flex-col">
                {events.map((event, i) => (
                    <DispatchRow
                        key={event.id}
                        event={event}
                        topBorder={i > 0}
                        asAnchor={asAnchors}
                    />
                ))}
            </ol>
        );
    }

    const groups = new Map<string, StockEvent[]>();
    for (const event of events) {
        const date = dispatchDate(event);
        const key = date ? monthKey(date) : "unknown";
        const bucket = groups.get(key) ?? [];
        bucket.push(event);
        groups.set(key, bucket);
    }
    const sortedKeys = Array.from(groups.keys()).sort((a, b) =>
        a < b ? 1 : a > b ? -1 : 0,
    );

    return (
        <div className="flex flex-col">
            {sortedKeys.map((key, groupIndex) => {
                const monthEvents = groups.get(key) ?? [];
                const count = monthCounts?.[key] ?? monthEvents.length;
                if (key === continuesMonth)
                    return (
                        <ol key={key} className="flex flex-col">
                            {monthEvents.map((event) => (
                                <DispatchRow
                                    key={event.id}
                                    event={event}
                                    topBorder
                                    asAnchor={asAnchors}
                                    titleAs="h4"
                                />
                            ))}
                        </ol>
                    );
                return (
                    <section
                        key={key}
                        id={`month-${key}`}
                        aria-labelledby={`month-${key}-title`}
                        className={`flex flex-col ${groupIndex > 0 || continuesMonth ? "pt-6" : ""}`}
                    >
                        <div className="flex items-baseline gap-3 border-b border-hairline-strong pb-2">
                            <h3
                                id={`month-${key}-title`}
                                className="text-base font-bold text-ink"
                            >
                                {monthLabel(key)}
                            </h3>
                            <span className="font-mono text-xs text-ink-faint">
                                {count} dispatch
                                {count === 1 ? "" : "es"}
                            </span>
                        </div>
                        <ol className="flex flex-col">
                            {monthEvents.map((event, i) => (
                                <DispatchRow
                                    key={event.id}
                                    event={event}
                                    topBorder={i > 0}
                                    asAnchor={asAnchors}
                                    titleAs="h4"
                                />
                            ))}
                        </ol>
                    </section>
                );
            })}
        </div>
    );
}
