import { eq } from "drizzle-orm";
import { getDb } from "@/lib/db/client";
import { hetznerConnections } from "@/lib/db/schema";

type Db = Awaited<ReturnType<typeof getDb>>;

/**
 * Removes everything Radar holds for a user before Better Auth deletes the user row.
 * Explicit rather than relying on SQLite foreign-key cascades being switched on.
 */
export async function deleteUserData(userId: string, db?: Db): Promise<void> {
    const conn = db ?? (await getDb());
    await conn
        .delete(hetznerConnections)
        .where(eq(hetznerConnections.userId, userId));
}
