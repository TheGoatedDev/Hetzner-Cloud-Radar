import { DCS, type DcCode, type FamilyId } from "@/lib/schema";
import { dispatchServerFamilyIds } from "@/lib/server-families";

export const DISPATCH_EVENTS = ["soldout", "restock"] as const;
export type DispatchEvent = (typeof DISPATCH_EVENTS)[number];

export const DISPATCH_SERVER_FAMILIES = dispatchServerFamilyIds();

export type DispatchPreferences = {
    events: DispatchEvent[];
    families: FamilyId[];
    datacentres: DcCode[];
};

export type TopicParts = {
    event: DispatchEvent;
    family: FamilyId;
    datacentre: DcCode;
};

export const DEFAULT_DISPATCH_PREFERENCES: DispatchPreferences = {
    events: [...DISPATCH_EVENTS],
    families: [...DISPATCH_SERVER_FAMILIES],
    datacentres: [...DCS],
};

const TOPIC_PREFIX = "hcr";

export function normalizeDispatchPreferences(
    input: DispatchPreferences,
): DispatchPreferences {
    return {
        events: DISPATCH_EVENTS.filter((event) => input.events.includes(event)),
        families: DISPATCH_SERVER_FAMILIES.filter((family) =>
            input.families.includes(family),
        ),
        datacentres: DCS.filter((datacentre) =>
            input.datacentres.includes(datacentre),
        ),
    };
}

/** Union of two selections, so adding alerts never drops existing ones. */
export function mergeDispatchPreferences(
    a: DispatchPreferences,
    b: DispatchPreferences,
): DispatchPreferences {
    return normalizeDispatchPreferences({
        events: [...a.events, ...b.events],
        families: [...a.families, ...b.families],
        datacentres: [...a.datacentres, ...b.datacentres],
    });
}

export function topicKey(parts: TopicParts) {
    return [
        TOPIC_PREFIX,
        parts.event,
        parts.family,
        parts.datacentre.toLowerCase(),
    ].join(":");
}

export function parseTopicKey(name: string): TopicParts | null {
    const [prefix, event, family, datacentre] = name.split(":");
    const normalizedFamily = family?.toLowerCase();

    if (
        prefix !== TOPIC_PREFIX ||
        !DISPATCH_EVENTS.includes(event as DispatchEvent) ||
        !normalizedFamily ||
        !DISPATCH_SERVER_FAMILIES.includes(normalizedFamily)
    ) {
        return null;
    }

    const dc = datacentre?.toUpperCase();
    if (!DCS.includes(dc as DcCode)) return null;

    return {
        event: event as DispatchEvent,
        family: normalizedFamily,
        datacentre: dc as DcCode,
    };
}

export function allTopicParts(): TopicParts[] {
    return DISPATCH_EVENTS.flatMap((event) =>
        DISPATCH_SERVER_FAMILIES.flatMap((family) =>
            DCS.map((datacentre) => ({ event, family, datacentre })),
        ),
    );
}

export function selectedTopicKeys(preferences: DispatchPreferences) {
    const normalized = normalizeDispatchPreferences(preferences);

    return normalized.events.flatMap((event) =>
        normalized.families.flatMap((family) =>
            normalized.datacentres.map((datacentre) =>
                topicKey({ event, family, datacentre }),
            ),
        ),
    );
}

export function dispatchEventFromState(state: string): DispatchEvent {
    return state === "ongoing-out" ? "soldout" : "restock";
}
