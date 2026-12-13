// Turns the snipe form's text fields into the API body. Shared by the form and its tests.

/** Comma- or newline-separated values, trimmed, empties dropped. */
export const parseList = (text: string) =>
    text
        .split(/[\n,]/)
        .map((v) => v.trim())
        .filter(Boolean);

/** Hetzner resources may be named or numbered; all digits means an ID. */
export const parseRef = (value: string): string | number =>
    /^\d+$/.test(value) ? Number(value) : value;

/** `key=value` per line. Returns an error message for the first bad line. */
export function parseLabels(text: string): Record<string, string> | string {
    const labels: Record<string, string> = {};
    for (const line of text
        .split("\n")
        .map((l) => l.trim())
        .filter(Boolean)) {
        const at = line.indexOf("=");
        if (at <= 0) return `Label "${line}" needs the form key=value.`;
        labels[line.slice(0, at).trim()] = line.slice(at + 1).trim();
    }
    return labels;
}

/** `cx23 @ FSN1` for display; stored and sent as `cx23@fsn1`. */
export const formatCandidate = (candidate: string) => {
    const [type, location] = candidate.split("@");
    return `${type} @ ${location?.toUpperCase()}`;
};

export const formatEuro = (amount: number) =>
    new Intl.NumberFormat("en-GB", {
        style: "currency",
        currency: "EUR",
        minimumFractionDigits: 2,
        maximumFractionDigits: 4,
    }).format(amount);

/** Worst-case hourly cost of a snipe: its priciest Candidate times count. Null if unknown. */
export function worstCaseHourly(
    prices: Record<string, number>,
    target: string[],
    count: number,
): number | null {
    const known = target.map((c) => prices[c]);
    // One unpriced target could be the priciest, so the worst case is unknown.
    if (known.length === 0 || known.some((p) => p === undefined)) return null;
    return Math.max(...(known as number[])) * count;
}

/** Prefilled new-snipe URL for one type in one datacentre. */
export const snipeHref = (type: string, dc: string) =>
    `/snipes/new?target=${encodeURIComponent(`${type.toLowerCase()}@${dc.toLowerCase()}`)}`;
