import { getAvailabilityReadModel } from "@/lib/availability/read-model";
import { renderLlmsTxt } from "@/lib/markdown/pages";
import { PUBLIC_READ_CACHE } from "@/lib/markdown/response";

// Keep in sync with POLL_INTERVAL_SECONDS in cadence.ts
export const revalidate = 1200;

export async function GET() {
    const data = await getAvailabilityReadModel();
    return new Response(renderLlmsTxt(data), {
        headers: {
            "Content-Type": "text/plain; charset=utf-8",
            // Never pin a fallback payload in the CDN; next hit should retry DB.
            "Cache-Control": data.usingFallback
                ? "no-store"
                : PUBLIC_READ_CACHE,
        },
    });
}
