import { and, eq, inArray } from "drizzle-orm";
import type { LibSQLDatabase } from "drizzle-orm/libsql";
import {
    type Candidate,
    candidateKey,
    FatalError,
    type Hcloud,
    HcloudError,
    orderable,
    type Resolved,
    validate,
} from "hcloud-snipe";
import * as schema from "../../src/lib/db/schema";
import { tokenContext, userDataContext } from "../../src/lib/sealing/contexts";
import { toManifest } from "../../src/lib/snipes/config";
import { open, type SealingKeys } from "./open";

const { hetznerConnections, hostedSnipeEvents, hostedSnipes } = schema;
type Db = LibSQLDatabase<typeof schema>;
type Row = typeof hostedSnipes.$inferSelect;
type EventKind = (typeof schema.HOSTED_SNIPE_EVENT_KINDS)[number];

/** What survives between ticks in memory; rebuilt from the DB after a restart. */
export type WorkerState = {
    /** Resolved resource IDs per snipe, keyed by snipe id + updatedAt so edits re-validate. */
    resolved: Map<string, Resolved>;
    /** Candidates in stock on the previous tick, per snipe, to record each Sighting once. */
    seen: Map<string, Set<string>>;
};

export const newWorkerState = (): WorkerState => ({
    resolved: new Map(),
    seen: new Map(),
});

export type TickDeps = {
    db: Db;
    keys: SealingKeys;
    /** Radar's own token: the one shared poll every snipe's Sightings come from. */
    radar: Hcloud;
    /** A client on a user's token, for validation and Claims. */
    hcloudFor: (token: string) => Hcloud;
    state: WorkerState;
    now?: () => Date;
    log?: (message: string) => void;
};

export type TickResult = {
    activeSnipes: number;
    checked: number;
    invalid: number;
    sightings: number;
};

const isAuthError = (error: unknown) =>
    error instanceof HcloudError &&
    (error.status === 401 || error.status === 403);

/** hcloud-snipe's validation message without the Manifest framing users never see. */
export const invalidReason = (error: Error) =>
    error.message
        .split("\n")
        .filter((line) => !line.startsWith("invalid Manifest "))
        .map((line) =>
            line.replace(/^\s*- /, "").replace(/^snipe [a-z0-9-]+: /, ""),
        )
        .join("\n");

export async function tick(deps: TickDeps): Promise<TickResult> {
    const { db, state } = deps;
    const now = deps.now ?? (() => new Date());
    const log = deps.log ?? console.error;
    const result: TickResult = {
        activeSnipes: 0,
        checked: 0,
        invalid: 0,
        sightings: 0,
    };

    const rows = await db
        .select()
        .from(hostedSnipes)
        .where(inArray(hostedSnipes.status, ["checking", "watching"]));
    result.activeSnipes = rows.length;
    if (rows.length === 0) return result;

    const at = () => now().toISOString();
    const event = (
        snipeId: string,
        kind: EventKind,
        extra: Partial<typeof hostedSnipeEvents.$inferInsert> = {},
    ) =>
        db
            .insert(hostedSnipeEvents)
            .values({ snipeId, kind, at: at(), ...extra });
    const setStatus = (
        row: Row,
        status: Row["status"],
        reason: string | null = null,
    ) =>
        db
            .update(hostedSnipes)
            .set({ status, statusReason: reason, updatedAt: at() })
            .where(eq(hostedSnipes.id, row.id));

    const types = [
        ...new Set(
            rows.flatMap((r) =>
                ((r.config.target as string[]) ?? []).map(
                    (c) => c.split("@")[0] as string,
                ),
            ),
        ),
    ];
    const available = orderable(await deps.radar.serverTypes(types));

    const connectionIds = [...new Set(rows.map((r) => r.connectionId))];
    const connections = new Map(
        (
            await db
                .select()
                .from(hetznerConnections)
                .where(inArray(hetznerConnections.id, connectionIds))
        ).map((c) => [c.id, c]),
    );

    for (const row of rows) {
        const connection = connections.get(row.connectionId);
        if (!connection?.sealedToken) {
            await setStatus(
                row,
                "paused",
                "The Hetzner connection was purged. Add its token again.",
            );
            await event(row.id, "paused", { detail: "connection purged" });
            continue;
        }

        let token: string;
        let userData: string | undefined;
        try {
            token = await open(
                connection.sealedToken,
                tokenContext(connection.id),
                deps.keys,
            );
            userData = row.sealedUserData
                ? await open(
                      row.sealedUserData,
                      userDataContext(row.id),
                      deps.keys,
                  )
                : undefined;
        } catch {
            await setStatus(
                row,
                "paused",
                "Radar could not decrypt this snipe's secrets. Add the connection again.",
            );
            await event(row.id, "paused", { detail: "decrypt failed" });
            continue;
        }

        const { manifest, snipe } = toManifest(row.id, {
            name: row.name,
            count: row.count,
            target: (row.config.target as string[]) ?? [],
            server: {
                ...(row.config.server as Record<string, unknown>),
                user_data: userData,
            },
        });
        const hcloud = deps.hcloudFor(token);
        const cacheKey = `${row.id}:${row.updatedAt}`;

        let resolved = state.resolved.get(cacheKey);
        if (resolved === undefined) {
            result.checked++;
            try {
                resolved = (await validate(hcloud, manifest)).get(snipe);
            } catch (error) {
                if (error instanceof FatalError || isAuthError(error)) {
                    const reason = invalidReason(error as Error);
                    result.invalid++;
                    await setStatus(row, "invalid", reason);
                    await event(row.id, "invalid", { detail: reason });
                    continue;
                }
                log(
                    `snipe ${row.id}: validate failed, retrying next tick: ${(error as Error).message}`,
                );
                continue;
            }
            if (resolved === undefined) continue;
            if (row.status === "checking") {
                await setStatus(row, "watching");
                // updatedAt moved; cache under the new key so the next tick skips validation.
                const [fresh] = await db
                    .select({ updatedAt: hostedSnipes.updatedAt })
                    .from(hostedSnipes)
                    .where(eq(hostedSnipes.id, row.id));
                state.resolved.set(`${row.id}:${fresh?.updatedAt}`, resolved);
            } else {
                state.resolved.set(cacheKey, resolved);
            }
        }

        const sighted: Candidate[] = snipe.target.filter((c) =>
            available.has(candidateKey(c)),
        );
        const previous = state.seen.get(row.id) ?? new Set();
        const current = new Set(sighted.map(candidateKey));
        for (const key of current) {
            if (previous.has(key)) continue;
            result.sightings++;
            await event(row.id, "sighting", { candidate: key });
        }
        state.seen.set(row.id, current);

        await db
            .update(hetznerConnections)
            .set({ lastActiveAt: at() })
            .where(and(eq(hetznerConnections.id, connection.id)));
    }
    return result;
}
