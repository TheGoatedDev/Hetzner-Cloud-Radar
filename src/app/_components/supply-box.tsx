import { STOCK, SUPPLY_SERIES, type SupplyDay } from "@/lib/schema";
import { SupplyChart } from "./supply-chart";

export function SupplyBox({ days }: { days: SupplyDay[] }) {
    return (
        <section
            aria-labelledby="supply-history"
            className="flex flex-col gap-3 border border-hairline-strong bg-paper-raised px-4 py-3"
        >
            <h2 id="supply-history" className="text-sm font-bold text-ink">
                Supply, last {days.length} days
            </h2>
            <SupplyChart days={days} />
            <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-ink-soft">
                {SUPPLY_SERIES.map((series) => (
                    <li
                        key={series.key}
                        className="flex items-baseline gap-1.5"
                    >
                        <span
                            aria-hidden
                            className="inline-block h-2.5 w-3"
                            style={{ background: series.fill }}
                        />
                        {"label" in series
                            ? series.label
                            : STOCK[series.stock].label}
                    </li>
                ))}
            </ul>
        </section>
    );
}
