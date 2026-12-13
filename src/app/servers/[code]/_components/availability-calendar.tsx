import type { CalendarRow } from "@/lib/availability/server-detail";
import { DC_META, STOCK, type Stock } from "@/lib/schema";

const SUMMARY_ORDER: Stock[] = [
    "available",
    "limited",
    "sold-out",
    "not-offered",
    "unknown",
];

// Available stays neutral graphite (only exceptions carry hue); unknown (no poll that day) is an outline so gaps read as gaps.
const CELL: Record<Stock, string> = {
    available: "bg-[var(--chart-available)]",
    limited: "bg-degraded",
    "sold-out": "bg-down",
    "not-offered": "bg-hairline",
    unknown: "border border-hairline-strong",
};

const LEGEND: Stock[] = ["available", "limited", "sold-out", "unknown"];

function summary(row: CalendarRow) {
    return SUMMARY_ORDER.filter((state) => row.totals[state] > 0)
        .map(
            (state) =>
                `${row.totals[state]} ${row.totals[state] === 1 ? "day" : "days"} ${STOCK[state].label.toLowerCase()}`,
        )
        .join(" · ");
}

function shortDate(iso: string) {
    return new Date(`${iso}T00:00:00Z`).toLocaleString("en-GB", {
        day: "numeric",
        month: "short",
        timeZone: "UTC",
    });
}

export function AvailabilityCalendar({ rows }: { rows: CalendarRow[] }) {
    const days = rows[0]?.days ?? [];
    const first = days[0]?.date;
    const last = days.at(-1)?.date;
    // Month starts as axis ticks, placed by day index.
    const ticks = days
        .map((d, i) => ({ date: d.date, i }))
        .filter(({ date, i }) => i > 2 && date.endsWith("-01"));

    return (
        <div className="flex flex-col gap-3">
            {rows.map((row) => (
                <div
                    key={row.dc}
                    className="grid grid-cols-[56px_minmax(0,1fr)] items-start gap-x-3 sm:grid-cols-[72px_minmax(0,1fr)] sm:gap-x-4 lg:grid-cols-[72px_minmax(0,1fr)_minmax(0,12rem)] lg:items-center"
                >
                    <h3
                        className="pt-0.5 font-mono text-sm font-semibold tracking-[0.08em] text-ink"
                        title={`${DC_META[row.dc].city}, ${DC_META[row.dc].country}`}
                    >
                        {row.dc}
                    </h3>
                    <div className="flex min-w-0 flex-col gap-1 lg:contents">
                        <div aria-hidden className="flex h-6 gap-px">
                            {row.days.map((day) => (
                                <span
                                    key={day.date}
                                    title={`${day.date} · ${STOCK[day.state].label}`}
                                    className={`min-w-0 flex-1 ${CELL[day.state]}`}
                                />
                            ))}
                        </div>
                        <p className="font-mono text-xs text-ink-soft">
                            {summary(row)}
                        </p>
                    </div>
                </div>
            ))}
            {first && last ? (
                <div className="grid grid-cols-[56px_minmax(0,1fr)] gap-x-3 sm:grid-cols-[72px_minmax(0,1fr)] sm:gap-x-4">
                    <div
                        aria-hidden
                        className="relative col-start-2 h-4 font-mono text-xs text-ink-faint"
                    >
                        <span className="absolute left-0">
                            {shortDate(first)}
                        </span>
                        {ticks.map(({ date, i }) => (
                            <span
                                key={date}
                                className="absolute hidden -translate-x-1/2 sm:inline"
                                style={{ left: `${(i / days.length) * 100}%` }}
                            >
                                {shortDate(date)}
                            </span>
                        ))}
                        <span className="absolute right-0">
                            {shortDate(last)}
                        </span>
                    </div>
                </div>
            ) : null}
            <ul className="flex flex-wrap gap-x-5 gap-y-1 pt-1 text-xs text-ink-soft">
                {LEGEND.map((state) => (
                    <li key={state} className="flex items-center gap-1.5">
                        <span
                            aria-hidden
                            className={`inline-block h-2.5 w-2.5 ${CELL[state]}`}
                        />
                        {state === "limited"
                            ? "Limited, flickered that day"
                            : STOCK[state].label}
                    </li>
                ))}
            </ul>
            {first && last ? (
                <p className="text-xs text-ink-faint">
                    <span className="font-mono">
                        {first} to {last}
                    </span>
                    , UTC days. Limited means the server flickered between
                    available and sold out that day.
                </p>
            ) : null}
        </div>
    );
}
