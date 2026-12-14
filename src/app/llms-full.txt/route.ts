import {
    formatObservedAt,
    getAvailabilityReadModel,
    getDispatchEvents,
    getLatestPollAt,
} from "@/lib/availability/read-model";
import { getServerDetail } from "@/lib/availability/server-detail";
import {
    renderDispatchesMd,
    renderHomeMd,
    renderLlmsFullTxt,
    renderMethodologyMd,
    renderServerMd,
} from "@/lib/markdown/pages";
import { PUBLIC_READ_CACHE } from "@/lib/markdown/response";

// Keep in sync with POLL_INTERVAL_SECONDS in cadence.ts
export const revalidate = 1200;

const WINDOW_DAYS = 60;
const LIMIT = 200;

export async function GET() {
    const [data, latestAt] = await Promise.all([
        getAvailabilityReadModel(),
        getLatestPollAt(),
    ]);
    const events = latestAt
        ? await getDispatchEvents(latestAt, LIMIT, WINDOW_DAYS)
        : [];
    const observedAt = latestAt
        ? formatObservedAt(latestAt)
        : "awaiting first poll";

    // Sequential so one ISR refresh doesn't open a query per server type at once.
    const servers: string[] = [];
    for (const type of data.families.flatMap((f) => f.types)) {
        const detail = await getServerDetail(type.code);
        if (detail) servers.push(renderServerMd(detail, observedAt));
    }

    const body = renderLlmsFullTxt([
        renderHomeMd(data),
        renderMethodologyMd(observedAt),
        renderDispatchesMd(events, observedAt, WINDOW_DAYS),
        ...servers,
    ]);
    return new Response(body, {
        headers: {
            "Content-Type": "text/plain; charset=utf-8",
            // Never pin a fallback payload in the CDN; next hit should retry DB.
            "Cache-Control": data.usingFallback
                ? "no-store"
                : PUBLIC_READ_CACHE,
        },
    });
}
