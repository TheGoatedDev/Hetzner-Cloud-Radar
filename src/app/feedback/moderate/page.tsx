import { eq } from "drizzle-orm";
import type { Metadata } from "next";
import { getObservedAtLabel } from "@/lib/availability/read-model";
import { getDb } from "@/lib/db/client";
import { feedback } from "@/lib/db/schema";
import { verifyModeration } from "@/lib/feedback/token";
import { PageFrame } from "../../_components/page-frame";
import { PageHead } from "../../_components/page-layout";

export const metadata: Metadata = {
    title: "Moderate feedback",
    robots: { index: false, follow: false },
};

const RESULT_COPY: Record<string, string> = {
    approved: "Approved. It now shows on the reviews page.",
    rejected: "Rejected. The reviewer sees it as not published.",
    stale: "The review changed or was deleted after this link was made. Use the newest Discord message.",
    invalid: "This moderation link is not valid or has expired.",
};

export default async function ModeratePage({
    searchParams,
}: {
    searchParams: Promise<{ t?: string; result?: string }>;
}) {
    const { t, result } = await searchParams;
    const claim = result ? null : await verifyModeration(t);
    const [row] = claim
        ? await (await getDb())
              .select()
              .from(feedback)
              .where(eq(feedback.id, claim.id))
        : [];
    const stale = claim && (!row || row.rev !== claim.rev);

    return (
        <PageFrame observedAt={await getObservedAtLabel()}>
            <PageHead title="Moderate feedback" />
            <div className="flex max-w-[62ch] flex-col gap-4 pt-6 pb-12 text-base leading-[1.6] text-ink">
                {result ? (
                    <p>{RESULT_COPY[result] ?? RESULT_COPY.invalid}</p>
                ) : !claim ? (
                    <p>{RESULT_COPY.invalid}</p>
                ) : stale || !row ? (
                    <p>{RESULT_COPY.stale}</p>
                ) : (
                    <form
                        method="post"
                        action="/api/feedback/moderate"
                        className="flex flex-col gap-4"
                    >
                        <input type="hidden" name="t" value={t} />
                        <blockquote className="border-l-2 border-hairline-strong pl-4">
                            <p className="font-mono text-sm">
                                {row.rating}/5 ·{" "}
                                {row.displayName ?? "Anonymous"}
                            </p>
                            {row.note ? (
                                <p className="mt-2">{row.note}</p>
                            ) : null}
                        </blockquote>
                        <button
                            type="submit"
                            className={`min-h-11 w-fit px-5 py-2 text-sm font-bold transition-colors ${
                                claim.action === "approve"
                                    ? "bg-accent text-on-accent hover:bg-accent-deep"
                                    : "border border-down text-down"
                            }`}
                        >
                            {claim.action === "approve"
                                ? "Approve and publish"
                                : "Reject"}
                        </button>
                    </form>
                )}
            </div>
        </PageFrame>
    );
}
