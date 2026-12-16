import type { Metadata } from "next";
import { headers } from "next/headers";
import Link from "next/link";
import { getObservedAtLabel } from "@/lib/availability/read-model";
import { getDb } from "@/lib/db/client";
import { feedbackEmail } from "@/lib/feedback/identity";
import { feedbackSchema } from "@/lib/feedback/input";
import { feedbackStatus, getFeedback } from "@/lib/feedback/store";
import { PageFrame } from "../_components/page-frame";
import { PageHead } from "../_components/page-layout";
import { FeedbackForm } from "./_components/feedback-form";

export const metadata: Metadata = {
    title: "Feedback",
    description: "Tell us how Hetzner Cloud Radar is doing.",
    robots: { index: false, follow: false },
};

type Search = { key?: string; from?: string; type?: string; region?: string };

// Reuse the API schema's tolerant parsing for the link's context params.
const context = feedbackSchema.pick({
    from: true,
    serverType: true,
    region: true,
});

export default async function FeedbackPage({
    searchParams,
}: {
    searchParams: Promise<Search>;
}) {
    const search = await searchParams;
    const { from, serverType, region } = context.parse({
        from: search.from,
        serverType: search.type,
        region: search.region,
    });
    const email = await feedbackEmail(search.key, await headers());
    const row = email ? await getFeedback(await getDb(), email) : null;

    return (
        <PageFrame observedAt={await getObservedAtLabel()}>
            <PageHead title="Feedback">
                How is Radar doing? Rate it and add a note if you like. A person
                reads every reply.
            </PageHead>
            {email ? (
                <FeedbackForm
                    feedbackKey={search.key}
                    from={from}
                    serverType={serverType}
                    region={region}
                    existing={
                        row
                            ? {
                                  rating: row.rating,
                                  note: row.note,
                                  displayName: row.displayName,
                                  public: row.public,
                                  status: feedbackStatus(row),
                                  olderVersionLive:
                                      row.approvedAt !== null &&
                                      row.approvedRev !== row.rev &&
                                      row.public,
                              }
                            : null
                    }
                />
            ) : (
                <div className="flex max-w-[62ch] flex-col gap-4 pt-6 pb-12 text-base leading-[1.6] text-ink-soft">
                    <p>
                        {search.key
                            ? "This feedback link is not valid. Use the link in your latest Radar email."
                            : "Feedback is one per email address, so Radar needs to know who you are."}{" "}
                        Open the link in a Radar email, or sign in.
                    </p>
                    <Link
                        href={`/sign-in?next=${encodeURIComponent("/feedback")}`}
                        className="min-h-11 w-fit bg-accent px-5 py-2.5 text-sm font-bold text-on-accent transition-colors hover:bg-accent-deep"
                    >
                        Sign in
                    </Link>
                </div>
            )}
        </PageFrame>
    );
}
