import { readServerTypeDetails } from "@/lib/availability/server-detail";
import { getDb } from "@/lib/db/client";
import { serverTypes } from "@/lib/db/schema";

/** Gross hourly price in EUR by `type@location` (lowercase), from the last discovery. */
export async function getHourlyPrices(): Promise<Record<string, number>> {
    const db = await getDb();
    const rows = await db
        .select({ code: serverTypes.code, raw: serverTypes.raw })
        .from(serverTypes);
    const prices: Record<string, number> = {};
    for (const row of rows) {
        for (const [dc, price] of Object.entries(
            readServerTypeDetails(row.raw).prices,
        )) {
            const hourly = Number(price?.hourly);
            if (Number.isFinite(hourly) && hourly > 0) {
                prices[`${row.code.toLowerCase()}@${dc.toLowerCase()}`] =
                    hourly;
            }
        }
    }
    return prices;
}
