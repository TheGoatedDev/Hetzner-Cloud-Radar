import { STOCK, type Stock } from "@/lib/schema";
import { StockGlyph } from "../stock-glyph";

const LEGEND_STATES: Stock[] = [
    "available",
    "limited",
    "sold-out",
    "not-offered",
    "unknown",
];

export function Legend() {
    return (
        <ul
            aria-label="Legend"
            className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-ink-soft"
        >
            {LEGEND_STATES.map((s) => (
                <li key={s} className="flex items-baseline gap-1.5">
                    <StockGlyph stock={s} className="glyph w-3 text-center" />
                    <span>{STOCK[s].label}</span>
                </li>
            ))}
        </ul>
    );
}
