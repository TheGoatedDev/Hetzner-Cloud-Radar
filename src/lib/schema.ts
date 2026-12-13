export type Stock =
    | "available"
    | "limited"
    | "sold-out"
    | "not-offered"
    | "unknown";

type StockMeta = {
    label: string;
    glyph: string;
    textClass: string;
    bgClass: string;
    cssVar: string;
};

export const STOCK: Record<Stock, StockMeta> = {
    available: {
        label: "Available",
        glyph: "●",
        textClass: "text-operational",
        bgClass: "bg-operational",
        cssVar: "var(--status-operational)",
    },
    limited: {
        label: "Limited",
        glyph: "◐",
        textClass: "text-degraded",
        bgClass: "bg-degraded",
        cssVar: "var(--status-degraded)",
    },
    "sold-out": {
        label: "Sold out",
        glyph: "■",
        textClass: "text-down",
        bgClass: "bg-down",
        cssVar: "var(--status-down)",
    },
    "not-offered": {
        label: "Not offered",
        glyph: "·",
        textClass: "text-absent",
        bgClass: "bg-absent",
        cssVar: "var(--status-absent)",
    },
    unknown: {
        label: "Unknown",
        glyph: "○",
        textClass: "text-unknown",
        bgClass: "bg-unknown",
        cssVar: "var(--status-unknown)",
    },
};

export const DCS = ["NBG1", "FSN1", "HEL1", "ASH", "HIL", "SIN"] as const;
export type DcCode = (typeof DCS)[number];

export const DC_META: Record<DcCode, { city: string; country: string }> = {
    NBG1: { city: "Nuremberg", country: "DE" },
    FSN1: { city: "Falkenstein", country: "DE" },
    HEL1: { city: "Helsinki", country: "FI" },
    ASH: { city: "Ashburn", country: "US" },
    HIL: { city: "Hillsboro", country: "US" },
    SIN: { city: "Singapore", country: "SG" },
};

type ServerType = {
    code: string;
    cores: number;
    ram: number;
    disk: number;
    stock: Record<DcCode, Stock>;
};

export type FamilyId = string;

export type Family = {
    id: FamilyId;
    label: string;
    kicker: string;
    blurb: string;
    types: ServerType[];
};

export type StockEvent = {
    id: string;
    serverTypeCode: string;
    startedAt: string;
    resolvedAt: string | null;
    durationLabel: string;
    scope: string;
    title: string;
    body: string;
    state: "ongoing-out" | "resolved-restock" | "ongoing-rollout";
};

/** Dispatch ids start with the observation time as an ISO string, which itself contains colons. */
export function dispatchDate(event: StockEvent): Date | null {
    const iso = /^\d{4}-\d{2}-\d{2}T[\d:.]+Z/.exec(event.id)?.[0];
    return iso ? new Date(iso) : null;
}

export type SupplyDay = {
    date: string;
    available: number;
    limited: number;
    soldOut: number;
};

export const SUPPLY_SERIES = [
    { key: "available", stock: "available", fill: "var(--chart-available)" },
    {
        key: "limited",
        stock: "limited",
        label: "Limited (flickered)",
        fill: "var(--status-degraded)",
    },
    { key: "soldOut", stock: "sold-out", fill: "var(--status-down)" },
] as const satisfies ReadonlyArray<{
    key: keyof Omit<SupplyDay, "date">;
    stock: Stock;
    label?: string;
    fill: string;
}>;

export function sumSupplyDay(day: SupplyDay) {
    return SUPPLY_SERIES.reduce((total, series) => total + day[series.key], 0);
}

export function formatChartLabel(iso: string): string {
    const d = new Date(`${iso}T00:00:00Z`);
    const month = d.toLocaleString("en-US", {
        month: "short",
        timeZone: "UTC",
    });

    return `${month} ${d.getUTCDate()}`;
}
