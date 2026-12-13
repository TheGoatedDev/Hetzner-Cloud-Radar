import { and, eq, inArray } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/lib/db/client";
import {
    hetznerConnections,
    hostedSnipeEvents,
    hostedSnipes,
} from "@/lib/db/schema";
import { tokenContext } from "@/lib/sealing/contexts";
import { seal } from "@/lib/sealing/seal";
import { checkHetznerToken } from "./hetzner-check";

export const connectionInput = z.object({
    name: z.string().trim().min(1, "Name the connection.").max(60),
    // Hetzner tokens are 64 characters; allow some slack for future formats.
    token: z
        .string()
        .trim()
        .regex(
            /^[A-Za-z0-9]{32,128}$/,
            "That does not look like a Hetzner API token.",
        ),
});

type Db = Awaited<ReturnType<typeof getDb>>;

export async function addConnection(
    userId: string,
    input: z.output<typeof connectionInput>,
    {
        db,
        check = checkHetznerToken,
    }: { db?: Db; check?: typeof checkHetznerToken } = {},
): Promise<{ ok: true; id: string } | { ok: false; error: string }> {
    const problem = await check(input.token);
    if (problem) return { ok: false, error: problem };
    const id = crypto.randomUUID();
    const now = new Date().toISOString();
    await (db ?? (await getDb())).insert(hetznerConnections).values({
        id,
        userId,
        name: input.name,
        sealedToken: await seal(input.token, tokenContext(id)),
        tokenHint: input.token.slice(-4),
        createdAt: now,
        lastActiveAt: now,
    });
    return { ok: true, id };
}

export async function listConnections(userId: string) {
    const db = await getDb();
    return db
        .select({
            id: hetznerConnections.id,
            name: hetznerConnections.name,
            tokenHint: hetznerConnections.tokenHint,
            createdAt: hetznerConnections.createdAt,
            purgedAt: hetznerConnections.purgedAt,
        })
        .from(hetznerConnections)
        .where(eq(hetznerConnections.userId, userId));
}

export async function deleteConnection(userId: string, id: string, db?: Db) {
    const conn = db ?? (await getDb());
    const owned = and(
        eq(hetznerConnections.id, id),
        eq(hetznerConnections.userId, userId),
    );
    const [row] = await conn
        .select({ id: hetznerConnections.id })
        .from(hetznerConnections)
        .where(owned);
    if (!row) return false;
    // Snipes on this connection cannot run without its token.
    const snipes = conn
        .select({ id: hostedSnipes.id })
        .from(hostedSnipes)
        .where(eq(hostedSnipes.connectionId, id));
    await conn
        .delete(hostedSnipeEvents)
        .where(inArray(hostedSnipeEvents.snipeId, snipes));
    await conn.delete(hostedSnipes).where(eq(hostedSnipes.connectionId, id));
    const deleted = await conn
        .delete(hetznerConnections)
        .where(
            and(
                eq(hetznerConnections.id, id),
                eq(hetznerConnections.userId, userId),
            ),
        )
        .returning({ id: hetznerConnections.id });
    return deleted.length > 0;
}

/**
 * Seals a new token onto an existing connection (after a purge or a rotated token) and
 * sends its paused snipes back to checking.
 */
export async function reconnect(
    userId: string,
    id: string,
    token: string,
    {
        db,
        check = checkHetznerToken,
    }: { db?: Db; check?: typeof checkHetznerToken } = {},
): Promise<{ ok: true } | { ok: false; status: number; error: string }> {
    const conn = db ?? (await getDb());
    const owned = and(
        eq(hetznerConnections.id, id),
        eq(hetznerConnections.userId, userId),
    );
    const [row] = await conn
        .select({ id: hetznerConnections.id })
        .from(hetznerConnections)
        .where(owned);
    if (!row) return { ok: false, status: 404, error: "Not found" };
    const problem = await check(token);
    if (problem) return { ok: false, status: 422, error: problem };
    const now = new Date().toISOString();
    await conn
        .update(hetznerConnections)
        .set({
            sealedToken: await seal(token, tokenContext(id)),
            tokenHint: token.slice(-4),
            purgedAt: null,
            lastActiveAt: now,
        })
        .where(owned);
    await conn
        .update(hostedSnipes)
        .set({ status: "checking", statusReason: null, updatedAt: now })
        .where(
            and(
                eq(hostedSnipes.connectionId, id),
                // Watching snipes cached resource IDs from the old token; re-check them too.
                inArray(hostedSnipes.status, ["paused", "watching"]),
            ),
        );
    return { ok: true };
}
