import { z } from "zod";
import { getDiscordEnv } from "@/env";

/** Emails that link to /feedback, passed as `?from=`. */
export const feedbackSources = ["restock", "snipe_fulfilled"] as const;
export type FeedbackSource = (typeof feedbackSources)[number];

export const feedbackSchema = z.object({
    rating: z.number().int().min(1).max(5),
    note: z
        .string()
        .trim()
        .max(1000, "Keep the note under 1000 characters.")
        .optional()
        .transform((note) => (note ? note : undefined)),
    // Unknown or missing source still counts as feedback, just untagged.
    from: z.enum(feedbackSources).optional().catch(undefined),
    turnstileToken: z.string().min(1, "Complete the bot check first."),
});

export type Feedback = Omit<z.infer<typeof feedbackSchema>, "turnstileToken">;

export function feedbackDiscordContent(input: Feedback) {
    return [
        "Feedback",
        `Rating: ${"★".repeat(input.rating)}${"☆".repeat(5 - input.rating)} (${input.rating}/5)`,
        input.note ? `Note: ${input.note}` : null,
        `From: ${input.from ?? "direct"}`,
        `At: ${new Date().toISOString()}`,
    ]
        .filter((line): line is string => line !== null)
        .join("\n");
}

export async function sendFeedback(input: Feedback) {
    const env = getDiscordEnv();
    const webhookUrl =
        env.DISCORD_FEEDBACK_WEBHOOK_URL ??
        env.DISCORD_UNSUBSCRIBE_FEEDBACK_WEBHOOK_URL;

    if (!webhookUrl) {
        return { sent: false, skippedReason: "webhook not configured" };
    }

    const response = await fetch(webhookUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
            content: feedbackDiscordContent(input),
            // Public form: never let a note ping @everyone or a role.
            allowed_mentions: { parse: [] },
        }),
    });

    if (!response.ok) {
        throw new Error(`Discord webhook failed with ${response.status}`);
    }

    return { sent: true };
}
