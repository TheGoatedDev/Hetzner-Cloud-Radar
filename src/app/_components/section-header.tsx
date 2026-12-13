import type { ElementType } from "react";

export function SectionHeader({
    kicker,
    title,
    blurb,
    as: TitleTag = "h2",
}: {
    kicker: string;
    title: string;
    blurb?: string;
    as?: Extract<ElementType, "h1" | "h2">;
}) {
    return (
        <div className="flex flex-col gap-2 border-b border-hairline-strong pb-3">
            <div className="flex items-baseline justify-between gap-6">
                <TitleTag className="text-xl font-bold tracking-tight text-pretty text-ink">
                    {title}
                </TitleTag>
                <span className="shrink-0 font-mono text-xs text-ink-faint">
                    {kicker}
                </span>
            </div>
            {blurb ? (
                <p className="max-w-[68ch] text-base leading-[1.55] text-ink-soft">
                    {blurb}
                </p>
            ) : null}
        </div>
    );
}
