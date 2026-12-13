import Link from "next/link";
import { STOCK, type Stock, type StockEvent } from "@/lib/schema";

const STOCK_FOR: Record<StockEvent["state"], Stock> = {
    "ongoing-out": "sold-out",
    "resolved-restock": "available",
    "ongoing-rollout": "limited",
};

const EVENT_LABEL: Record<StockEvent["state"], string> = {
    "ongoing-out": "Sold out",
    "resolved-restock": "Restocked",
    "ongoing-rollout": "Newly offered",
};

export function RecentDispatches({ events }: { events: StockEvent[] }) {
    return (
        <section
            aria-labelledby="recent-dispatches"
            className="flex flex-col border border-hairline-strong bg-paper-raised"
        >
            <header className="flex items-baseline justify-between border-b border-hairline-strong px-4 py-3">
                <h2
                    id="recent-dispatches"
                    className="text-sm font-bold text-ink"
                >
                    Recent dispatches
                </h2>
                <Link
                    href="/dispatches"
                    className="text-xs text-ink-soft underline-offset-4 hover:text-accent hover:underline"
                >
                    All dispatches
                </Link>
            </header>
            {events.length === 0 ? (
                <p className="px-4 py-4 text-sm text-ink-soft">
                    The wire has been quiet. No dispatches in the last thirty
                    days.
                </p>
            ) : (
                <ol>
                    {events.map((e, i) => {
                        const stock = STOCK_FOR[e.state];
                        return (
                            <li
                                key={e.id}
                                className={`grid grid-cols-[16px_1fr] gap-x-2 px-4 py-2.5 ${i > 0 ? "border-t border-hairline" : ""}`}
                            >
                                <span
                                    aria-hidden
                                    className={`glyph pt-0.5 text-sm leading-none ${STOCK[stock].textClass}`}
                                >
                                    {STOCK[stock].glyph}
                                </span>
                                <div className="flex min-w-0 flex-col">
                                    <Link
                                        href={`/dispatches#${e.id}`}
                                        className="text-sm font-semibold text-ink hover:text-accent"
                                    >
                                        <span className="sr-only">
                                            {EVENT_LABEL[e.state]}:{" "}
                                        </span>
                                        {e.title}
                                    </Link>
                                    <span className="font-mono text-xs text-ink-soft">
                                        {e.startedAt} · {e.durationLabel}
                                    </span>
                                </div>
                            </li>
                        );
                    })}
                </ol>
            )}
        </section>
    );
}
