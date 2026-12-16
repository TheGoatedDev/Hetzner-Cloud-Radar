import type { Metadata } from "next";
import Link from "next/link";
import { getObservedAtLabel } from "@/lib/availability/read-model";
import { getReviewSummary } from "@/lib/feedback/summary";
import { PageFrame } from "../_components/page-frame";
import { PageGrid, PageHead, RailPanel } from "../_components/page-layout";
import { ReviewQuote } from "../_components/reviews-panel";

export const revalidate = 300;

export const metadata: Metadata = {
    title: "Reviews",
    description: "What people who use Hetzner Cloud Radar say about it.",
    alternates: { canonical: "/reviews" },
};

export default async function ReviewsPage() {
    const summary = await getReviewSummary();
    const reviews = summary?.reviews ?? [];

    return (
        <PageFrame observedAt={await getObservedAtLabel()}>
            <PageHead
                title="Reviews"
                facts={
                    summary?.average != null
                        ? [
                              {
                                  label: "Average",
                                  value: `${summary.average.toFixed(1)} / 5`,
                              },
                              { label: "Ratings", value: summary.total },
                          ]
                        : undefined
                }
            >
                Ratings from Radar users. The average counts every rating;
                quotes show only when the author chose to publish and a person
                approved them.
            </PageHead>
            <PageGrid
                narrow
                rail={
                    <RailPanel title="Leave a review">
                        <p>
                            Use the feedback link in any Radar email, or{" "}
                            <Link
                                href="/feedback"
                                className="text-ink underline underline-offset-4 hover:text-accent"
                            >
                                sign in and leave one
                            </Link>
                            .
                        </p>
                    </RailPanel>
                }
            >
                {reviews.length === 0 ? (
                    <p className="text-base text-ink-soft">
                        No published reviews yet.
                    </p>
                ) : (
                    <ol className="flex flex-col divide-y divide-hairline">
                        {reviews.map((review) => (
                            <li key={review.id} className="py-5 first:pt-0">
                                <ReviewQuote review={review} />
                            </li>
                        ))}
                    </ol>
                )}
            </PageGrid>
        </PageFrame>
    );
}
