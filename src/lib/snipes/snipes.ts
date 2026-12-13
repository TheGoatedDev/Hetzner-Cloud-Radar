import { and, desc, eq, inArray } from "drizzle-orm";
import { getDb } from "@/lib/db/client";
import {
    hetznerConnections,
    hostedSnipeEvents,
    hostedSnipes,
} from "@/lib/db/schema";
import { userDataContext } from "@/lib/sealing/contexts";
import { seal } from "@/lib/sealing/seal";
import {
    ACTIVE_STATUSES,
    type HostedSnipeInput,
    hostedSnipeInput,
    MAX_ACTIVE_SNIPES,
    toManifest,
} from "./config";

type Db = Awaited<ReturnType<typeof getDb>>;

export async function createSnipe(
    userId: string,
    raw: unknown,
    db?: Db,
): Promise<{ ok: true; id: string } | { ok: false; error: string }> {
    const parsed = hostedSnipeInput.safeParse(raw);
    if (!parsed.success) {
        return {
            ok: false,
            error: parsed.error.issues[0]?.message ?? "Invalid snipe.",
        };
    }
    const input = parsed.data;
    if (!input.confirmBilling && !input.dryRun) {
        return {
            ok: false,
            error: "Confirm you understand Hetzner bills each server this snipe creates.",
        };
    }
    const conn = db ?? (await getDb());

    const [connection] = await conn
        .select({
            id: hetznerConnections.id,
            purgedAt: hetznerConnections.purgedAt,
        })
        .from(hetznerConnections)
        .where(
            and(
                eq(hetznerConnections.id, input.connectionId),
                eq(hetznerConnections.userId, userId),
            ),
        );
    if (!connection) return { ok: false, error: "Pick a Hetzner connection." };
    if (connection.purgedAt) {
        return {
            ok: false,
            error: "That connection was purged. Add its token again first.",
        };
    }

    const active = await conn
        .select({ id: hostedSnipes.id })
        .from(hostedSnipes)
        .where(
            and(
                eq(hostedSnipes.userId, userId),
                inArray(hostedSnipes.status, [...ACTIVE_STATUSES]),
            ),
        );
    if (active.length >= MAX_ACTIVE_SNIPES) {
        return {
            ok: false,
            error: `You already have ${MAX_ACTIVE_SNIPES} active snipes. Cancel one first.`,
        };
    }

    const id = crypto.randomUUID();
    const { user_data, ...server } = input.server;
    try {
        toManifest(id, { ...input, server: { ...server, user_data } });
    } catch (error) {
        return { ok: false, error: (error as Error).message };
    }

    const now = new Date().toISOString();
    await conn.insert(hostedSnipes).values({
        id,
        userId,
        connectionId: input.connectionId,
        name: input.name,
        count: input.count,
        config: { target: input.target, server },
        sealedUserData: user_data
            ? await seal(user_data, userDataContext(id))
            : null,
        dryRun: input.dryRun,
        status: "checking",
        createdAt: now,
        updatedAt: now,
    });
    return { ok: true, id };
}

export async function listSnipes(userId: string) {
    const db = await getDb();
    return db
        .select({
            id: hostedSnipes.id,
            name: hostedSnipes.name,
            count: hostedSnipes.count,
            config: hostedSnipes.config,
            dryRun: hostedSnipes.dryRun,
            status: hostedSnipes.status,
            statusReason: hostedSnipes.statusReason,
            createdAt: hostedSnipes.createdAt,
            connectionName: hetznerConnections.name,
        })
        .from(hostedSnipes)
        .innerJoin(
            hetznerConnections,
            eq(hetznerConnections.id, hostedSnipes.connectionId),
        )
        .where(eq(hostedSnipes.userId, userId))
        .orderBy(desc(hostedSnipes.createdAt));
}

export async function listEvents(snipeIds: string[], db?: Db) {
    if (snipeIds.length === 0) return [];
    const conn = db ?? (await getDb());
    return conn
        .select()
        .from(hostedSnipeEvents)
        .where(inArray(hostedSnipeEvents.snipeId, snipeIds))
        .orderBy(desc(hostedSnipeEvents.at), desc(hostedSnipeEvents.id))
        .limit(200);
}

export type { HostedSnipeInput };

export type SnipeAction =
    | { action: "cancel" }
    | { action: "resume" }
    | { action: "dry-run"; dryRun: boolean; confirmBilling?: boolean };

/** Applies a dashboard action to one of the user's snipes. */
export async function updateSnipe(
    userId: string,
    id: string,
    body: SnipeAction,
    db?: Db,
): Promise<{ ok: true } | { ok: false; status: number; error: string }> {
    const conn = db ?? (await getDb());
    const mine = and(eq(hostedSnipes.id, id), eq(hostedSnipes.userId, userId));
    const [row] = await conn.select().from(hostedSnipes).where(mine);
    if (!row) return { ok: false, status: 404, error: "Not found" };
    const done = row.status === "cancelled" || row.status === "fulfilled";
    const now = new Date().toISOString();

    if (body.action === "cancel") {
        if (done) return { ok: true };
        await conn
            .update(hostedSnipes)
            .set({ status: "cancelled", statusReason: null, updatedAt: now })
            .where(mine);
        return { ok: true };
    }
    if (body.action === "resume") {
        if (row.status !== "paused" && row.status !== "invalid") {
            return {
                ok: false,
                status: 409,
                error: "Only paused or invalid snipes can be retried.",
            };
        }
        await conn
            .update(hostedSnipes)
            .set({ status: "checking", statusReason: null, updatedAt: now })
            .where(mine);
        return { ok: true };
    }
    if (done) return { ok: false, status: 409, error: "This snipe has ended." };
    if (!body.dryRun && body.confirmBilling !== true) {
        return {
            ok: false,
            status: 400,
            error: "Confirm you understand Hetzner bills each server this snipe creates.",
        };
    }
    await conn
        .update(hostedSnipes)
        .set({ dryRun: body.dryRun, updatedAt: now })
        .where(mine);
    return { ok: true };
}
