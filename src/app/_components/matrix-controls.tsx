"use client";

import { type ReactNode, useState } from "react";
import { DC_META, DCS, type DcCode } from "@/lib/schema";

const SAFE = /^[a-z0-9-]+$/i;

function Chip({
    pressed,
    onClick,
    children,
}: {
    pressed: boolean;
    onClick: () => void;
    children: ReactNode;
}) {
    return (
        <button
            type="button"
            aria-pressed={pressed}
            onClick={onClick}
            className={`min-h-8 shrink-0 cursor-pointer border px-3 text-xs font-medium transition-colors ${
                pressed
                    ? "border-ink bg-ink text-paper"
                    : "border-hairline-strong text-ink-soft hover:border-accent hover:text-accent"
            }`}
        >
            {children}
        </button>
    );
}

// Filters hide whole family tbodies; on phones one datacentre column owns the screen.
export function MatrixControls({
    families,
    legend,
    children,
}: {
    families: { id: string; label: string }[];
    legend: ReactNode;
    children: ReactNode;
}) {
    const [family, setFamily] = useState("all");
    const [dc, setDc] = useState<DcCode>("NBG1");
    const rules = [
        family !== "all" && SAFE.test(family)
            ? `.mx tbody[data-family]:not([data-family="${family}"]){display:none}`
            : "",
        `@media (max-width:639px){.mx .dc-col:not(.dc-${dc}){display:none}}`,
    ].join("");

    return (
        <div className="flex flex-col gap-3">
            <style>{rules}</style>
            <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
                <fieldset className="flex min-w-0 flex-wrap gap-2">
                    <legend className="sr-only">Filter by server family</legend>
                    <Chip
                        pressed={family === "all"}
                        onClick={() => setFamily("all")}
                    >
                        All families
                    </Chip>
                    {families.map((f) => (
                        <Chip
                            key={f.id}
                            pressed={family === f.id}
                            onClick={() => setFamily(f.id)}
                        >
                            {f.label}
                        </Chip>
                    ))}
                </fieldset>
                <div className="hidden lg:ml-auto lg:block">{legend}</div>
            </div>
            <fieldset className="flex gap-2 overflow-x-auto sm:hidden">
                <legend className="sr-only">Datacentre shown</legend>
                {DCS.map((code) => (
                    <Chip
                        key={code}
                        pressed={dc === code}
                        onClick={() => setDc(code)}
                    >
                        <span title={DC_META[code].city}>{code}</span>
                    </Chip>
                ))}
            </fieldset>
            {children}
            <div className="lg:hidden">{legend}</div>
        </div>
    );
}
