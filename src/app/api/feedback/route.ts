import { revalidatePath } from "next/cache";
import { getDb } from "@/lib/db/client";
import { sendFeedbackToDiscord } from "@/lib/feedback/discord";
import { feedbackEmail } from "@/lib/feedback/identity";
import { feedbackSchema } from "@/lib/feedback/input";
import {
    deleteFeedback,
    feedbackStatus,
    saveFeedback,
} from "@/lib/feedback/store";
import { captureServer } from "@/lib/posthog-server";

/** Unticking public or deleting must hide a review now, not after the 5 min ISR window. */
function refreshPublicPages() {
    revalidatePath("/reviews");
    revalidatePath("/");
}

const noIdentity = () =>
    Response.json(
        { error: "Open the link in a Radar email, or sign in." },
        { status: 401 },
    );

export async function POST(request: Request) {
    const parsed = feedbackSchema.safeParse(
        await request.json().catch(() => null),
    );
    if (!parsed.success) {
        return Response.json(
            {
                error:
                    parsed.error.issues[0]?.message ??
                    "Invalid feedback request",
            },
            { status: 400 },
        );
    }

    const { key, ...input } = parsed.data;
    const email = await feedbackEmail(key, request.headers);
    if (!email) return noIdentity();

    const { row, previous } = await saveFeedback(await getDb(), email, input);
    refreshPublicPages();

    // The row is saved; a Discord or PostHog failure must not fail the request.
    await sendFeedbackToDiscord(row, previous).catch((error) => {
        console.error("Feedback webhook failed", error);
    });
    await captureServer(
        previous ? "feedback_updated" : "feedback_submitted",
        {
            rating: row.rating,
            previous_rating: previous?.rating,
            note: row.note,
            public: row.public,
            source: row.lastFrom ?? "direct",
            server_type: row.serverType,
            region: row.region,
        },
        email,
    );

    return Response.json({ ok: true, status: feedbackStatus(row) });
}

export async function DELETE(request: Request) {
    const body = (await request.json().catch(() => null)) as {
        key?: unknown;
    } | null;
    const key = typeof body?.key === "string" ? body.key : undefined;
    const email = await feedbackEmail(key, request.headers);
    if (!email) return noIdentity();

    await deleteFeedback(await getDb(), email);
    refreshPublicPages();
    await captureServer("feedback_deleted", {}, email);
    return Response.json({ ok: true });
}
