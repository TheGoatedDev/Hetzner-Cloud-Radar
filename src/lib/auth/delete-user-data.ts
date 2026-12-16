import { eq, inArray, sql } from "drizzle-orm";
import { getDb } from "@/lib/db/client";
import {
    feedback,
    hetznerConnections,
    hostedSnipeEvents,
    hostedSnipes,
    user,
} from "@/lib/db/schema";

type Db = Awaited<ReturnType<typeof getDb>>;

/**
 * Removes everything Radar holds for a user before Better Auth deletes the user row.
 * Explicit rather than relying on SQLite foreign-key cascades being switched on.
 */
export async function deleteUserData(userId: string, db?: Db): Promise<void> {
    const conn = db ?? (await getDb());
    const snipes = conn
        .select({ id: hostedSnipes.id })
        .from(hostedSnipes)
        .where(eq(hostedSnipes.userId, userId));
    await conn
        .delete(hostedSnipeEvents)
        .where(inArray(hostedSnipeEvents.snipeId, snipes));
    await conn.delete(hostedSnipes).where(eq(hostedSnipes.userId, userId));
    await conn
        .delete(hetznerConnections)
        .where(eq(hetznerConnections.userId, userId));
    // Feedback is keyed by email, not user id.
    await conn.delete(feedback).where(
        inArray(
            feedback.email,
            conn
                .select({ email: sql<string>`lower(${user.email})` })
                .from(user)
                .where(eq(user.id, userId)),
        ),
    );
}
