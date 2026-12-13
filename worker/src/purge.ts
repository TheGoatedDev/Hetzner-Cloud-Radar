import {
    and,
    eq,
    inArray,
    isNotNull,
    isNull,
    lt,
    notExists,
} from "drizzle-orm";
import type { LibSQLDatabase } from "drizzle-orm/libsql";
import * as schema from "../../src/lib/db/schema";

const { hetznerConnections, hostedSnipes, user } = schema;
export const IDLE_PURGE_DAYS = 7;

/**
 * Deletes sealed tokens of connections with no checking or watching snipe for
 * IDLE_PURGE_DAYS. Returns the owners to tell.
 */
export async function purgeIdleConnections(
    db: LibSQLDatabase<typeof schema>,
    now = new Date(),
): Promise<{ id: string; name: string; email: string }[]> {
    const cutoff = new Date(
        now.getTime() - IDLE_PURGE_DAYS * 86_400_000,
    ).toISOString();
    const idle = await db
        .select({
            id: hetznerConnections.id,
            name: hetznerConnections.name,
            email: user.email,
        })
        .from(hetznerConnections)
        .innerJoin(user, eq(user.id, hetznerConnections.userId))
        .where(
            and(
                isNotNull(hetznerConnections.sealedToken),
                isNull(hetznerConnections.purgedAt),
                lt(hetznerConnections.lastActiveAt, cutoff),
                notExists(
                    db
                        .select({ id: hostedSnipes.id })
                        .from(hostedSnipes)
                        .where(
                            and(
                                eq(
                                    hostedSnipes.connectionId,
                                    hetznerConnections.id,
                                ),
                                inArray(hostedSnipes.status, [
                                    "checking",
                                    "watching",
                                ]),
                            ),
                        ),
                ),
            ),
        );
    if (idle.length === 0) return [];
    await db
        .update(hetznerConnections)
        .set({ sealedToken: null, purgedAt: now.toISOString() })
        .where(
            inArray(
                hetznerConnections.id,
                idle.map((c) => c.id),
            ),
        );
    return idle;
}
