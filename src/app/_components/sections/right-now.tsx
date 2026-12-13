type Totals = {
    tracked: number;
    available: number;
    limited: number;
    soldOut: number;
    notOffered: number;
    unknown: number;
};

function Counter({
    label,
    value,
    tone = "text-ink",
}: {
    label: string;
    value: number;
    tone?: string;
}) {
    return (
        <div className="flex flex-col border-l border-hairline-strong pl-3">
            <dd className={`order-1 font-mono text-xl font-semibold ${tone}`}>
                {value}
            </dd>
            <dt className="order-2 text-xs leading-tight text-ink-soft">
                {label}
            </dt>
        </div>
    );
}

export function headline(totals: Totals, noPoll: boolean) {
    if (noPoll) return { lead: "", rest: "No successful poll yet" };
    if (totals.soldOut === 0)
        return {
            lead: "",
            rest:
                totals.unknown > 0
                    ? `Nothing sold out; ${totals.unknown} pairs unknown`
                    : "Every offered pair is available",
        };
    const offered = totals.available + totals.limited + totals.soldOut;
    return {
        lead: String(totals.soldOut),
        rest: ` of ${offered} offered pairs sold out`,
    };
}

export function RightNow({
    totals,
    noPoll,
    observedAt,
}: {
    totals: Totals;
    noPoll: boolean;
    observedAt: string;
}) {
    const waiting = noPoll;
    const h = headline(totals, noPoll);

    return (
        <section
            aria-labelledby="right-now"
            className="flex flex-wrap items-end gap-x-12 gap-y-4"
        >
            <div className="flex min-w-0 flex-col gap-1">
                <h1
                    id="right-now"
                    className="text-2xl font-extrabold tracking-tight text-balance text-ink sm:text-3xl"
                >
                    {h.lead ? (
                        <span className="text-down">{h.lead}</span>
                    ) : null}
                    {h.rest}
                </h1>
                <p
                    className={`text-sm text-ink-soft ${waiting ? "" : "md:hidden"}`}
                >
                    {waiting ? (
                        "Cells read Unknown until the first poll lands. Nothing here is a guess."
                    ) : (
                        <>
                            Observed{" "}
                            <span className="font-mono text-ink">
                                {observedAt}
                            </span>
                            .
                        </>
                    )}
                </p>
            </div>
            <dl className="grid grid-cols-4 gap-x-3 sm:flex sm:gap-x-6">
                <Counter label="Available" value={totals.available} />
                <Counter
                    label="Limited today"
                    value={totals.limited}
                    tone={totals.limited > 0 ? "text-degraded" : "text-ink"}
                />
                <Counter
                    label="Sold out"
                    value={totals.soldOut}
                    tone={totals.soldOut > 0 ? "text-down" : "text-ink"}
                />
                <Counter label="Not offered" value={totals.notOffered} />
            </dl>
        </section>
    );
}
