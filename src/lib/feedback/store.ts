import { and, avg, count, desc, eq, isNotNull, sql } from "drizzle-orm";
import type { Db } from "@/lib/db/client";
import { feedback } from "@/lib/db/schema";
import type { ModerationClaim } from "./token";

export type FeedbackRow = typeof feedback.$inferSelect;

export type FeedbackInput = {
    rating: number;
    note?: string;
    displayName?: string;
    public: boolean;
    from?: string;
    serverType?: string;
    region?: string;
};

export type FeedbackStatus =
    | "private"
    | "pending"
    | "published"
    | "not_published";

export function feedbackStatus(row: FeedbackRow): FeedbackStatus {
    if (!row.public) return "private";
    if (row.approvedRev === row.rev) return "published";
    if (row.rejectedRev === row.rev) return "not_published";
    return "pending";
}

export async function getFeedback(db: Db, email: string) {
    const [row] = await db
        .select()
        .from(feedback)
        .where(eq(feedback.email, email.toLowerCase()));
    return row ?? null;
}

/** Create or overwrite the one review for this email. Each save is a new revision. */
export async function saveFeedback(
    db: Db,
    email: string,
    input: FeedbackInput,
): Promise<{ row: FeedbackRow; previous: FeedbackRow | null }> {
    const previous = await getFeedback(db, email);
    const now = new Date();
    const fields = {
        rating: input.rating,
        note: input.note ?? null,
        displayName: input.displayName ?? null,
        public: input.public,
        lastFrom: input.from ?? null,
        serverType: input.serverType ?? null,
        region: input.region ?? null,
        updatedAt: now,
    };
    const [row] = await db
        .insert(feedback)
        .values({
            id: crypto.randomUUID(),
            email: email.toLowerCase(),
            ...fields,
            createdAt: now,
        })
        .onConflictDoUpdate({
            target: feedback.email,
            set: { ...fields, rev: sql`${feedback.rev} + 1` },
        })
        .returning();
    if (!row) throw new Error("feedback upsert returned no row");
    return { row, previous };
}

export async function deleteFeedback(db: Db, email: string) {
    await db.delete(feedback).where(eq(feedback.email, email.toLowerCase()));
}

/** "stale": the review changed after the link was made, or is gone. */
export async function moderateFeedback(
    db: Db,
    claim: ModerationClaim,
): Promise<"approved" | "rejected" | "stale"> {
    const [row] = await db
        .select()
        .from(feedback)
        .where(eq(feedback.id, claim.id));
    if (!row || row.rev !== claim.rev) return "stale";

    const set =
        claim.action === "approve"
            ? {
                  approvedRev: row.rev,
                  approvedAt: new Date(),
                  publishedRating: row.rating,
                  publishedNote: row.note,
                  publishedName: row.displayName,
              }
            : { rejectedRev: row.rev };
    // rev in the WHERE: a save racing this click must not get approved unseen.
    const done = await db
        .update(feedback)
        .set(set)
        .where(and(eq(feedback.id, row.id), eq(feedback.rev, row.rev)))
        .returning({ id: feedback.id });
    if (done.length === 0) return "stale";
    return claim.action === "approve" ? "approved" : "rejected";
}

/** Below this many approved reviews, nothing samples them: one lonely quote reads as fake. */
export const MIN_PUBLIC_REVIEWS = 3;

export type PublicReview = {
    id: string;
    rating: number;
    note: string | null;
    name: string | null;
    approvedAt: Date;
};

/** Approved copies whose author still has "show publicly" on. */
export async function publicReviews(db: Db, limit = 100) {
    const rows = await db
        .select({
            id: feedback.id,
            rating: feedback.publishedRating,
            note: feedback.publishedNote,
            name: feedback.publishedName,
            approvedAt: feedback.approvedAt,
        })
        .from(feedback)
        .where(and(eq(feedback.public, true), isNotNull(feedback.approvedAt)))
        .orderBy(desc(feedback.approvedAt))
        .limit(limit);
    return rows as PublicReview[];
}

/** Samples for email. [] on failure: reviews must never block a dispatch. */
export async function emailReviews(db: Db): Promise<PublicReview[]> {
    try {
        return await publicReviews(db, MIN_PUBLIC_REVIEWS);
    } catch (error) {
        console.error("Email review sample failed", error);
        return [];
    }
}

/** Average over every rating, private included: only happy users opt in. */
export async function reviewStats(db: Db) {
    const [row] = await db
        .select({ average: avg(feedback.rating), total: count() })
        .from(feedback);
    return {
        average: row?.average ? Number(row.average) : null,
        total: row?.total ?? 0,
    };
}
