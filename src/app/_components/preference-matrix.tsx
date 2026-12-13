"use client";

import {
    DISPATCH_EVENTS,
    DISPATCH_SERVER_FAMILIES,
    type DispatchEvent,
} from "@/lib/marketing/preferences";
import { DC_META, DCS, type DcCode, type FamilyId } from "@/lib/schema";
import { dispatchServerFamilies } from "@/lib/server-families";

const FAMILY_OPTIONS = dispatchServerFamilies();

const EVENT_LABELS: Record<DispatchEvent, string> = {
    soldout: "Sold-out events",
    restock: "Restocks",
};

function toggleValue<T extends string>(
    values: readonly T[],
    value: T,
    checked: boolean,
): T[] {
    return checked
        ? [...new Set([...values, value])]
        : values.filter((item) => item !== value);
}

type GroupHeaderProps = {
    label: string;
    selected: number;
    total: number;
    disabled?: boolean;
    onToggleAll: () => void;
};

function GroupHeader({
    label,
    selected,
    total,
    disabled,
    onToggleAll,
}: GroupHeaderProps) {
    const allSelected = selected === total;
    return (
        <legend className="float-left mb-1 w-full p-0">
            <span className="flex w-full items-baseline justify-between gap-4">
                <span className="flex items-baseline gap-3 text-xs text-ink-soft">
                    <span>{label}</span>
                    <span className="font-mono text-2xs text-ink-faint">
                        <span className="sr-only">
                            {selected} of {total} selected
                        </span>
                        <span aria-hidden="true">
                            {selected} / {total}
                        </span>
                    </span>
                </span>
                <button
                    type="button"
                    disabled={disabled}
                    onClick={onToggleAll}
                    className="text-xs text-accent underline-offset-4 hover:underline disabled:opacity-50"
                >
                    {allSelected ? "Clear all" : "Select all"}
                </button>
            </span>
        </legend>
    );
}

type CheckRowProps = {
    checked: boolean;
    disabled?: boolean;
    onChange: (checked: boolean) => void;
    code: string;
    subtitle?: string;
    ruled?: boolean;
};

function CheckRow({
    checked,
    disabled,
    onChange,
    code,
    subtitle,
    ruled = false,
}: CheckRowProps) {
    return (
        <label
            className={`flex cursor-pointer gap-2.5 text-sm hover:text-ink ${
                ruled
                    ? "min-h-8 items-center border-b border-hairline"
                    : "items-baseline py-1"
            }`}
        >
            <input
                type="checkbox"
                name={code}
                checked={checked}
                disabled={disabled}
                onChange={(e) => onChange(e.target.checked)}
                className={`size-3.5 shrink-0 accent-accent ${ruled ? "" : "translate-y-0.5"}`}
            />
            <span
                className={`min-w-[3.5rem] break-words text-ink ${/\s/.test(code) ? "" : "font-mono"} ${ruled ? "font-semibold" : ""}`}
            >
                {code}
            </span>
            {subtitle ? (
                <span
                    className={`font-sans ${ruled ? "text-sm text-ink-soft" : "text-xs text-ink-faint"}`}
                >
                    {subtitle}
                </span>
            ) : null}
        </label>
    );
}

export type PreferenceMatrixProps = {
    events: DispatchEvent[];
    families: FamilyId[];
    datacentres: DcCode[];
    onEventsChange: (next: DispatchEvent[]) => void;
    onFamiliesChange: (next: FamilyId[]) => void;
    onDatacentresChange: (next: DcCode[]) => void;
    disabled?: boolean;
    /** Hairline-ruled rows in two columns, for the full-page preference editor. */
    ruled?: boolean;
};

export function PreferenceMatrix({
    events,
    families,
    datacentres,
    onEventsChange,
    onFamiliesChange,
    onDatacentresChange,
    disabled,
    ruled = false,
}: PreferenceMatrixProps) {
    return (
        <div className="flex flex-col gap-4">
            <fieldset className="flex flex-col gap-0.5">
                <GroupHeader
                    label="Events"
                    selected={events.length}
                    total={DISPATCH_EVENTS.length}
                    disabled={disabled}
                    onToggleAll={() =>
                        onEventsChange(
                            events.length === DISPATCH_EVENTS.length
                                ? []
                                : [...DISPATCH_EVENTS],
                        )
                    }
                />
                <div
                    className={
                        ruled
                            ? "grid grid-cols-1 sm:grid-cols-2"
                            : "flex flex-col"
                    }
                >
                    {DISPATCH_EVENTS.map((event) => (
                        <CheckRow
                            ruled={ruled}
                            key={event}
                            checked={events.includes(event)}
                            disabled={disabled}
                            onChange={(checked) =>
                                onEventsChange(
                                    toggleValue(events, event, checked),
                                )
                            }
                            code={EVENT_LABELS[event]}
                        />
                    ))}
                </div>
            </fieldset>

            <fieldset className="flex flex-col gap-0.5">
                <GroupHeader
                    label="Server families"
                    selected={families.length}
                    total={DISPATCH_SERVER_FAMILIES.length}
                    disabled={disabled}
                    onToggleAll={() =>
                        onFamiliesChange(
                            families.length === DISPATCH_SERVER_FAMILIES.length
                                ? []
                                : [...DISPATCH_SERVER_FAMILIES],
                        )
                    }
                />
                <div
                    className={`grid grid-cols-1 sm:grid-cols-2 ${ruled ? "sm:gap-x-6" : ""}`}
                >
                    {FAMILY_OPTIONS.map(({ id, meta }) => (
                        <CheckRow
                            ruled={ruled}
                            key={id}
                            checked={families.includes(id)}
                            disabled={disabled}
                            onChange={(checked) =>
                                onFamiliesChange(
                                    toggleValue(families, id, checked),
                                )
                            }
                            code={meta.label}
                            subtitle={meta.kicker}
                        />
                    ))}
                </div>
            </fieldset>

            <fieldset className="flex flex-col gap-0.5">
                <GroupHeader
                    label="Datacentres"
                    selected={datacentres.length}
                    total={DCS.length}
                    disabled={disabled}
                    onToggleAll={() =>
                        onDatacentresChange(
                            datacentres.length === DCS.length ? [] : [...DCS],
                        )
                    }
                />
                <div
                    className={`grid grid-cols-1 sm:grid-cols-2 ${ruled ? "sm:gap-x-6" : ""}`}
                >
                    {DCS.map((dc) => (
                        <CheckRow
                            ruled={ruled}
                            key={dc}
                            checked={datacentres.includes(dc)}
                            disabled={disabled}
                            onChange={(checked) =>
                                onDatacentresChange(
                                    toggleValue(datacentres, dc, checked),
                                )
                            }
                            code={dc}
                            subtitle={`${DC_META[dc].city}, ${DC_META[dc].country}`}
                        />
                    ))}
                </div>
            </fieldset>
        </div>
    );
}
