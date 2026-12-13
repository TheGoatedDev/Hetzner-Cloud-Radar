import Link from "next/link";
import { DC_META, DCS, type DcCode, type Family } from "@/lib/schema";
import { StockCell } from "./stock-cell";

export type DcTally = Record<DcCode, { soldOut: number; offered: number }>;

export function tallyByDc(families: Family[]): DcTally {
    return Object.fromEntries(
        DCS.map((dc) => {
            const cells = families.flatMap((f) =>
                f.types.map((t) => t.stock[dc]),
            );
            return [
                dc,
                {
                    soldOut: cells.filter((s) => s === "sold-out").length,
                    offered: cells.filter(
                        (s) => s !== "not-offered" && s !== "unknown",
                    ).length,
                },
            ];
        }),
    ) as DcTally;
}

function Plate({ dc, soldOut, offered }: { dc: DcCode } & DcTally[DcCode]) {
    const pct = offered > 0 ? Math.round((soldOut / offered) * 100) : 0;
    return (
        <div className="plate relative flex flex-col items-center gap-1 border border-hairline-strong bg-plate px-2 pt-2 pb-1.5">
            <span className="font-mono text-sm font-semibold tracking-[0.08em] text-ink">
                {dc}
            </span>
            <span className="hidden text-xs font-normal text-ink-soft sm:block">
                {DC_META[dc].city}
            </span>
            <span
                aria-hidden
                className="mt-1 block h-1 w-full bg-hairline-strong"
            >
                <span
                    className="block h-1 bg-down"
                    style={{ width: `${pct}%` }}
                />
            </span>
            <span className="font-mono text-xs font-normal text-ink">
                {offered > 0 ? `${soldOut}/${offered} sold out` : "No data"}
            </span>
        </div>
    );
}

export function AvailabilityMatrix({
    families,
    tally,
}: {
    families: Family[];
    tally: DcTally;
}) {
    return (
        <table className="mx w-full border-separate border-spacing-0 text-sm">
            <caption className="sr-only">
                Server type availability per datacentre. Select a cell for
                24-hour history.
            </caption>
            <thead>
                <tr>
                    <th
                        scope="col"
                        className="sticky top-0 z-10 bg-paper pr-2 pb-2 pl-3 text-left align-bottom text-xs font-medium text-ink-faint"
                    >
                        Type
                    </th>
                    <th
                        scope="col"
                        className="sticky top-0 z-10 bg-paper pr-2 pb-2 text-left align-bottom text-xs font-medium text-ink-faint"
                    >
                        Spec
                    </th>
                    {DCS.map((dc) => (
                        <th
                            key={dc}
                            scope="col"
                            className={`dc-col dc-${dc} sticky top-0 z-10 bg-paper px-0.5 pb-2 align-bottom sm:min-w-24`}
                        >
                            <span className="sr-only">
                                {DC_META[dc].city}, {DC_META[dc].country}.{" "}
                            </span>
                            <Plate dc={dc} {...tally[dc]} />
                        </th>
                    ))}
                </tr>
            </thead>
            {families.map((family) => (
                <tbody key={family.id} data-family={family.id}>
                    <tr>
                        <th
                            scope="rowgroup"
                            colSpan={2 + DCS.length}
                            className="border-b border-hairline-strong px-3 pt-4 pb-1 text-left text-xs font-normal text-ink-soft"
                        >
                            <span className="mr-2 font-mono text-sm font-semibold text-ink">
                                {family.label}
                            </span>
                            {family.kicker}
                            <span className="float-right font-mono text-ink-faint">
                                {family.types.length} types
                            </span>
                        </th>
                    </tr>
                    {family.types.map((t) => (
                        <tr key={t.code} className="group">
                            <th
                                scope="row"
                                className="border-b border-hairline py-0 pr-2 pl-3 text-left font-normal group-hover:bg-paper-raised"
                            >
                                <Link
                                    href={`/servers/${t.code.toLowerCase()}`}
                                    className="font-mono text-sm font-semibold tracking-[0.02em] text-ink underline decoration-hairline-strong underline-offset-4 hover:text-accent hover:decoration-accent"
                                    translate="no"
                                >
                                    {t.code}
                                </Link>
                            </th>
                            <td className="whitespace-nowrap border-b border-hairline py-0 pr-3 text-xs text-ink-soft group-hover:bg-paper-raised">
                                {t.cores}&nbsp;vCPU · {t.ram}&nbsp;GB · {t.disk}
                                &nbsp;GB
                            </td>
                            {DCS.map((dc) => (
                                <StockCell
                                    key={dc}
                                    stock={t.stock[dc]}
                                    dc={dc}
                                    type={t.code}
                                    familyId={family.id}
                                />
                            ))}
                        </tr>
                    ))}
                </tbody>
            ))}
        </table>
    );
}
