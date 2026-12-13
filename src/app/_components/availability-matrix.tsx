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
        <div className="plate relative flex flex-col gap-1 border border-hairline-strong bg-plate px-2 pt-1.5 pb-1 text-left">
            <span className="text-center font-mono text-sm font-semibold tracking-[0.08em] text-ink">
                {dc}
            </span>
            <span aria-hidden className="block h-1 w-full bg-hairline-strong">
                <span
                    className="block h-1 bg-down"
                    style={{ width: `${pct}%` }}
                />
            </span>
            <span className="whitespace-nowrap text-center text-xs font-normal text-ink-soft">
                {offered > 0 ? (
                    <>
                        <span className="font-mono text-ink">
                            {soldOut}/{offered}
                        </span>{" "}
                        sold out
                    </>
                ) : (
                    "No data"
                )}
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
        <table className="mx w-full border-separate border-spacing-0 text-sm sm:table-fixed">
            <colgroup>
                <col className="hidden w-28 sm:table-column" />
                <col className="sm:w-20" />
                <col className="sm:w-44" />
                {DCS.map((dc) => (
                    <col key={dc} className={`dc-col dc-${dc}`} />
                ))}
            </colgroup>
            <caption className="sr-only">
                Server type availability per datacentre. Select a cell for
                24-hour history.
            </caption>
            <thead>
                <tr>
                    <th
                        scope="col"
                        className="sticky top-0 z-10 hidden w-24 bg-paper pr-2 pb-1 pl-3 text-left align-bottom text-xs font-medium text-ink-faint sm:table-cell"
                    >
                        Family
                    </th>
                    <th
                        scope="col"
                        className="sticky top-0 z-10 bg-paper pr-2 pb-1 pl-3 text-left align-bottom text-xs font-medium text-ink-faint sm:pl-0"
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
                            className={`dc-col dc-${dc} sticky top-0 z-10 bg-paper px-0.5 pb-1 align-bottom`}
                            title={`${DC_META[dc].city}, ${DC_META[dc].country}`}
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
                    {/* phones: family label as a header row; wider screens: a rowspan column */}
                    <tr className="sm:hidden">
                        <th
                            scope="rowgroup"
                            colSpan={3 + DCS.length}
                            className="border-b border-hairline-strong px-3 pt-4 pb-1 text-left text-xs font-normal text-ink-soft"
                        >
                            <span className="mr-2 font-mono text-sm font-semibold text-ink">
                                {family.label}
                            </span>
                            {family.kicker}
                        </th>
                    </tr>
                    {family.types.map((t, i) => (
                        <tr key={t.code} className="group">
                            {i === 0 ? (
                                <th
                                    scope="rowgroup"
                                    rowSpan={family.types.length}
                                    className="hidden border-t border-b border-hairline-strong py-1 pr-2 pl-3 text-left align-top font-normal sm:table-cell"
                                >
                                    <span className="block font-mono text-sm font-semibold text-ink">
                                        {family.label}
                                    </span>
                                    <span className="block text-xs text-ink-soft">
                                        {family.kicker}
                                    </span>
                                </th>
                            ) : null}
                            <th
                                scope="row"
                                className={`border-b border-hairline py-0 pr-2 pl-3 text-left font-normal group-hover:bg-paper-raised sm:pl-0 ${i === 0 ? "sm:border-t sm:border-t-hairline-strong" : ""}`}
                            >
                                <Link
                                    href={`/servers/${t.code.toLowerCase()}`}
                                    className="font-mono text-sm font-semibold tracking-[0.02em] text-ink underline-offset-4 hover:text-accent hover:underline focus-visible:underline"
                                    translate="no"
                                >
                                    {t.code}
                                </Link>
                            </th>
                            <td
                                className={`whitespace-nowrap border-b border-hairline py-0 pr-3 text-xs text-ink-soft group-hover:bg-paper-raised ${i === 0 ? "sm:border-t sm:border-t-hairline-strong" : ""}`}
                            >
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
                                    firstInGroup={i === 0}
                                />
                            ))}
                        </tr>
                    ))}
                </tbody>
            ))}
        </table>
    );
}
