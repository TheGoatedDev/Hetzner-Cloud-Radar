import { PHASE_PRODUCTION_BUILD } from "next/constants";
import { getDispatchArchive } from "@/app/dispatches/archive";

// Keep in sync with POLL_INTERVAL_SECONDS in cadence.ts
export const revalidate = 300;

/** The full /dispatches list; the page shows the first rows and appends the rest from here. */
export async function GET() {
    const { latestAt, events } = await getDispatchArchive();

    if (!latestAt) {
        // ISR caches any response, so throw instead: Next keeps serving the last good entry.
        // At build there is no entry yet and a throw would fail the build; 503 makes the client
        // show its Atom fallback until the next revalidation.
        if (process.env.NEXT_PHASE !== PHASE_PRODUCTION_BUILD)
            throw new Error("dispatch archive unavailable");
        return Response.json({ events }, { status: 503 });
    }

    return Response.json({ events });
}
