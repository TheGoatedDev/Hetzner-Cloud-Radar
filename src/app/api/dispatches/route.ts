import { getDispatchArchive } from "@/app/dispatches/archive";

// Keep in sync with POLL_INTERVAL_SECONDS in cadence.ts
export const revalidate = 300;

/** The full /dispatches list; the page shows the first rows and appends the rest from here. */
export async function GET() {
    const { latestAt, events } = await getDispatchArchive();

    // Never pin an empty payload in ISR or CDN — next hit should retry DB.
    if (!latestAt) {
        return Response.json(
            { events },
            { headers: { "Cache-Control": "no-store" } },
        );
    }

    return Response.json({ events });
}
