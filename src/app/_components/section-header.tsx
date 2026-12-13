import type { ElementType, ReactNode } from "react";

/** Section title with an optional mono stamp at right (a value such as a date range, never a label). */
export function SectionHeader({
    title,
    meta,
    blurb,
    id,
    as: TitleTag = "h2",
}: {
    title: string;
    meta?: ReactNode;
    blurb?: ReactNode;
    id?: string;
    as?: Extract<ElementType, "h2" | "h3">;
}) {
    return (
        <div className="flex flex-col gap-3">
            <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 border-b border-hairline-strong pb-3">
                <TitleTag
                    id={id}
                    className="text-xl font-bold tracking-tight text-pretty text-ink"
                >
                    {title}
                </TitleTag>
                {meta ? (
                    <span className="font-mono text-xs text-ink-faint">
                        {meta}
                    </span>
                ) : null}
            </div>
            {blurb ? (
                <p className="max-w-[68ch] text-sm leading-[1.55] text-ink-soft">
                    {blurb}
                </p>
            ) : null}
        </div>
    );
}
