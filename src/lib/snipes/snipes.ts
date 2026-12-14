import { and, desc, eq, sql } from "drizzle-orm";
import { getDb } from "@/lib/db/client";
import {
    hetznerConnections,
    hostedSnipeEvents,
    hostedSnipes,
    user,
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
const CAP_ERROR = `You already have ${MAX_ACTIVE_SNIPES} active snipes. Cancel one first.`;

/** True while the user holds fewer than MAX_ACTIVE_SNIPES slots. Used inside a single
 * INSERT/UPDATE, run under `lockUser`: in Postgres (read committed) the statement
 * alone is not enough, two concurrent ones would both see the last free slot. */
const hasFreeSlot = (userId: string) => sql`(
    select count(*) from ${hostedSnipes}
    where ${hostedSnipes.userId} = ${userId}
    and ${hostedSnipes.status} in (${sql.join(
        ACTIVE_STATUSES.map((s) => sql`${s}`),
        sql`, `,
    )})
) < ${MAX_ACTIVE_SNIPES}`;

/** Serializes slot claims per user until the transaction ends. */
const lockUser = (tx: Db, userId: string) =>
    tx.execute(
        sql`select 1 from ${user} where ${user.id} = ${userId} for update`,
    );

/** Rows a `returning` statement gave back: postgres-js returns the rows, PGlite (tests) wraps them in { rows }. */
const returnedRows = (result: unknown) =>
    (Array.isArray(result) ? result : (result as { rows: unknown[] }).rows)
        .length;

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

    const id = crypto.randomUUID();
    const { user_data, ...server } = input.server;
    try {
        toManifest(id, { ...input, server: { ...server, user_data } });
    } catch (error) {
        return { ok: false, error: (error as Error).message };
    }
    const sealedUserData = user_data
        ? await seal(user_data, userDataContext(id))
        : null;

    const now = new Date().toISOString();
    const inserted = await conn.transaction(async (tx) => {
        await lockUser(tx, userId);
        return tx.execute(sql`
        insert into ${hostedSnipes} (id, user_id, connection_id, name, count, config,
            sealed_user_data, dry_run, status, created_at, updated_at)
        select ${id}, ${userId}, ${input.connectionId}, ${input.name}, ${input.count}::integer,
            ${JSON.stringify({ target: input.target, server })}::jsonb, ${sealedUserData},
            ${input.dryRun}::boolean, 'checking', ${now}, ${now}
        where ${hasFreeSlot(userId)}
        returning id`);
    });
    const created = returnedRows(inserted) === 1;
    if (!created) return { ok: false, error: CAP_ERROR };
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

/** The newest `perSnipe` events of each snipe, newest first. */
export async function listEvents(snipeIds: string[], db?: Db, perSnipe = 8) {
    if (snipeIds.length === 0) return [];
    const conn = db ?? (await getDb());
    const lists = await Promise.all(
        snipeIds.map((snipeId) =>
            conn
                .select()
                .from(hostedSnipeEvents)
                .where(eq(hostedSnipeEvents.snipeId, snipeId))
                .orderBy(desc(hostedSnipeEvents.at), desc(hostedSnipeEvents.id))
                .limit(perSnipe),
        ),
    );
    return lists.flat();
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
        // Paused already holds a slot; invalid does not, so retrying it needs a free one.
        const updated = await conn.transaction(async (tx) => {
            await lockUser(tx, userId);
            return tx.execute(sql`
            update ${hostedSnipes}
            set status = 'checking', status_reason = null, updated_at = ${now}
            where id = ${id} and user_id = ${userId}
            and (status = 'paused' or (status = 'invalid' and ${hasFreeSlot(userId)}))
            returning id`);
        });
        const resumed = returnedRows(updated) === 1;
        if (!resumed) return { ok: false, status: 409, error: CAP_ERROR };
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
