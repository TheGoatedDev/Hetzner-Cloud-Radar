import {
    getDispatchEvents,
    getLatestPollAt,
} from "@/lib/availability/read-model";

export const DISPATCH_WINDOW_DAYS = 60;
export const DISPATCH_LIMIT = 200;
/** Rows server-rendered into /dispatches; the rest load from /api/dispatches after hydration. */
export const DISPATCH_INITIAL = 20;

export async function getDispatchArchive() {
    const latestAt = await getLatestPollAt();
    const events = latestAt
        ? await getDispatchEvents(
              latestAt,
              DISPATCH_LIMIT,
              DISPATCH_WINDOW_DAYS,
          )
        : [];
    return { latestAt, events };
}
