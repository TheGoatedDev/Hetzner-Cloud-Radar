import type { PropsWithChildren, ReactNode } from "react";

/** Summary counter: mono figure over a Chivo label, left hairline. Must sit inside a <dl>. */
export function Counter({
    label,
    value,
    tone = "text-ink",
}: {
    label: string;
    value: ReactNode;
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

export type Fact = { label: string; value: ReactNode; tone?: string };

/** Interior page header: one h1, optional lede, optional counters at right. */
export function PageHead({
    title,
    code = false,
    children,
    facts,
}: PropsWithChildren<{
    title: string;
    /** Title is a code (server type), so it sets in mono. */
    code?: boolean;
    facts?: Fact[];
}>) {
    return (
        <div className="flex flex-col gap-6 border-b border-hairline-strong pt-6 pb-6 sm:pt-8 lg:flex-row lg:items-end lg:gap-12">
            <div className="flex min-w-0 flex-col gap-2">
                <h1
                    className={`text-2xl text-balance text-ink sm:text-3xl ${
                        code
                            ? "font-mono font-semibold tracking-[0.02em]"
                            : "font-extrabold tracking-tight"
                    }`}
                >
                    {title}
                </h1>
                {children ? (
                    <div className="max-w-[62ch] text-base leading-[1.55] text-pretty text-ink-soft">
                        {children}
                    </div>
                ) : null}
            </div>
            {facts?.length ? (
                <dl className="flex flex-wrap gap-x-6 gap-y-3 lg:ml-auto lg:shrink-0 lg:flex-nowrap">
                    {facts.map((f) => (
                        <Counter key={f.label} {...f} />
                    ))}
                </dl>
            ) : null}
        </div>
    );
}

/** Main column plus the 340px rail, as on the home page. `narrow` caps the main column for forms and prose. */
export function PageGrid({
    children,
    rail,
    narrow = false,
}: PropsWithChildren<{ rail?: ReactNode; narrow?: boolean }>) {
    const cols = rail
        ? narrow
            ? "lg:grid-cols-[minmax(0,720px)_340px] lg:justify-between"
            : "lg:grid-cols-[minmax(0,1fr)_340px]"
        : "";
    return (
        <div className={`grid grid-cols-1 gap-x-8 gap-y-10 pt-6 pb-12 ${cols}`}>
            <div
                className={`min-w-0 ${!rail && narrow ? "max-w-[720px]" : ""}`}
            >
                {children}
            </div>
            {rail ? (
                <aside className="flex min-w-0 flex-col gap-4">{rail}</aside>
            ) : null}
        </div>
    );
}

/** Raised rail panel (supply, recent dispatches pattern). */
export function RailPanel({
    title,
    children,
}: PropsWithChildren<{ title: string }>) {
    return (
        <section className="flex flex-col gap-2 border border-hairline-strong bg-paper-raised px-4 py-3 text-sm text-ink-soft">
            <h2 className="text-sm font-bold text-ink">{title}</h2>
            {children}
        </section>
    );
}

/** Riveted plate: only for the snipe prompt family of calls to action. */
export function RailPlate({
    title,
    children,
}: PropsWithChildren<{ title: string }>) {
    return (
        <section className="plate relative flex flex-col gap-3 border border-hairline-strong bg-plate px-4 py-4 text-sm text-ink-soft">
            <h2 className="text-sm font-bold text-ink">{title}</h2>
            {children}
        </section>
    );
}
