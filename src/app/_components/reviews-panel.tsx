import Link from "next/link";
import type { PublicReview } from "@/lib/feedback/store";
import type { ReviewSummary } from "@/lib/feedback/summary";

export type { ReviewSummary };

/** Hidden until a few reviews are approved, so the home rail never shows a lonely quote. */
export const MIN_PUBLIC_REVIEWS = 3;

export function Stars({ rating }: { rating: number }) {
    return (
        <span className="font-mono text-accent">
            <span aria-hidden="true">
                {"★".repeat(rating)}
                {"☆".repeat(5 - rating)}
            </span>
            <span className="sr-only">{rating} out of 5</span>
        </span>
    );
}

export function ReviewQuote({ review }: { review: PublicReview }) {
    return (
        <figure className="flex flex-col gap-1.5">
            <Stars rating={review.rating} />
            {review.note ? (
                <blockquote className="text-sm leading-[1.55] text-ink">
                    {review.note}
                </blockquote>
            ) : null}
            <figcaption className="text-xs text-ink-soft">
                {review.name ?? "Anonymous"}
            </figcaption>
        </figure>
    );
}

export function ReviewsPanel({ summary }: { summary: ReviewSummary | null }) {
    if (!summary || summary.reviews.length < MIN_PUBLIC_REVIEWS) return null;
    return (
        <section
            aria-labelledby="reviews-panel"
            className="flex flex-col border border-hairline-strong bg-paper-raised"
        >
            <header className="flex items-baseline justify-between border-b border-hairline-strong px-4 py-3">
                <h2 id="reviews-panel" className="text-sm font-bold text-ink">
                    Reviews
                </h2>
                <Link
                    href="/reviews"
                    className="text-xs text-ink-soft underline-offset-4 hover:text-accent hover:underline"
                >
                    All reviews
                </Link>
            </header>
            <div className="flex flex-col gap-4 px-4 py-4">
                {summary.average !== null ? (
                    <p className="text-sm text-ink-soft">
                        <span className="font-mono text-xl font-semibold text-ink">
                            {summary.average.toFixed(1)}
                        </span>{" "}
                        / 5 from {summary.total} ratings
                    </p>
                ) : null}
                {summary.reviews.slice(0, 3).map((review) => (
                    <ReviewQuote key={review.id} review={review} />
                ))}
            </div>
        </section>
    );
}
