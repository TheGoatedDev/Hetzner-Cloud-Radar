import { getDb } from "@/lib/db/client";
import { type PublicReview, publicReviews, reviewStats } from "./store";

export type ReviewSummary = {
    average: number | null;
    total: number;
    reviews: PublicReview[];
};

/** Null when the DB is unreachable: reviews are optional on public pages. */
export async function getReviewSummary(
    limit?: number,
): Promise<ReviewSummary | null> {
    try {
        const db = await getDb();
        const [stats, reviews] = await Promise.all([
            reviewStats(db),
            publicReviews(db, limit),
        ]);
        return { ...stats, reviews };
    } catch (error) {
        console.error("Review summary failed", error);
        return null;
    }
}
