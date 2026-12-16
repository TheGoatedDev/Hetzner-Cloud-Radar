import { feedbackSchema, sendFeedback } from "@/lib/marketing/feedback";
import { verifyTurnstileToken } from "@/lib/turnstile";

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

    const ip =
        request.headers.get("cf-connecting-ip") ??
        request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();

    const { turnstileToken, ...feedback } = parsed.data;
    if (!(await verifyTurnstileToken(turnstileToken, ip))) {
        return Response.json(
            { error: "Bot check failed. Refresh and try again." },
            { status: 403 },
        );
    }

    try {
        await sendFeedback(feedback);
    } catch (error) {
        console.error("Feedback webhook failed", error);
        return Response.json(
            { error: "Feedback could not be sent. Try again." },
            { status: 502 },
        );
    }

    return Response.json({ ok: true });
}
