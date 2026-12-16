import { getDiscordEnv } from "@/env";
import { SITE_URL } from "@/lib/site";
import type { FeedbackRow } from "./store";
import { signModeration } from "./token";

const stars = (n: number) => `${"★".repeat(n)}${"☆".repeat(5 - n)}`;

export async function feedbackDiscordContent(
    row: FeedbackRow,
    previous: FeedbackRow | null,
) {
    const rating =
        previous && previous.rating !== row.rating
            ? `${stars(previous.rating)} → ${stars(row.rating)} (${row.rating}/5)`
            : `${stars(row.rating)} (${row.rating}/5)`;
    const context = [row.serverType, row.region].filter(Boolean).join(" in ");
    const lines = [
        previous ? `**Feedback updated** (rev ${row.rev})` : "**New feedback**",
        `From: ${row.email}`,
        `Rating: ${rating}`,
        row.note ? `Note: ${row.note}` : null,
        row.public ? `Public as: ${row.displayName ?? "Anonymous"}` : "Private",
        `Source: ${row.lastFrom ?? "direct"}${context ? ` (${context})` : ""}`,
    ];

    if (row.public) {
        const link = async (action: "approve" | "reject") =>
            `${SITE_URL}/feedback/moderate?t=${await signModeration({ id: row.id, rev: row.rev, action })}`;
        lines.push(
            `[Approve](<${await link("approve")}>) · [Reject](<${await link("reject")}>)`,
        );
    }

    return lines.filter((line): line is string => line !== null).join("\n");
}

export async function sendFeedbackToDiscord(
    row: FeedbackRow,
    previous: FeedbackRow | null,
) {
    const env = getDiscordEnv();
    const webhookUrl =
        env.DISCORD_FEEDBACK_WEBHOOK_URL ??
        env.DISCORD_UNSUBSCRIBE_FEEDBACK_WEBHOOK_URL;
    if (!webhookUrl) return { sent: false };

    const response = await fetch(webhookUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
            content: await feedbackDiscordContent(row, previous),
            // Notes are user text: never let one ping @everyone or a role.
            allowed_mentions: { parse: [] },
            flags: 4, // SUPPRESS_EMBEDS
        }),
    });
    if (!response.ok) {
        throw new Error(`Discord webhook failed with ${response.status}`);
    }
    return { sent: true };
}
