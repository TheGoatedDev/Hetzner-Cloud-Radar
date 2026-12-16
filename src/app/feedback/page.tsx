import type { Metadata } from "next";
import { getObservedAtLabel } from "@/lib/availability/read-model";
import { type FeedbackSource, feedbackSources } from "@/lib/marketing/feedback";
import { PageFrame } from "../_components/page-frame";
import { PageHead } from "../_components/page-layout";
import { FeedbackForm } from "./_components/feedback-form";

export const metadata: Metadata = {
    title: "Feedback",
    description: "Tell us how Hetzner Cloud Radar is doing.",
    robots: { index: false, follow: false },
};

export default async function FeedbackPage({
    searchParams,
}: {
    searchParams: Promise<{ from?: string }>;
}) {
    const { from } = await searchParams;
    const source = feedbackSources.includes(from as FeedbackSource)
        ? (from as FeedbackSource)
        : undefined;

    return (
        <PageFrame observedAt={await getObservedAtLabel()}>
            <PageHead title="Feedback">
                How is Radar doing? Rate it and add a note if you like. A person
                reads every reply.
            </PageHead>
            <FeedbackForm from={source} />
        </PageFrame>
    );
}
