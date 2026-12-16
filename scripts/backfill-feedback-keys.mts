// Writes the feedback_key property on every contact in the marketing segment.
// Run once before the first broadcast with feedback links, and again after rotating FEEDBACK_JWT_SECRET:
//   node --env-file=.env.production.local --import tsx scripts/backfill-feedback-keys.mts
import { getResendEnv } from "../src/env";
import { resendJson } from "../src/lib/email/send";
import {
    FEEDBACK_KEY_PROPERTY,
    setFeedbackKey,
} from "../src/lib/marketing/resend";

const segmentId = getResendEnv().RESEND_MARKETING_SEGMENT_ID;
if (!segmentId) throw new Error("RESEND_MARKETING_SEGMENT_ID is not set");

// Fallback "none" makes a contact without a key land on the sign-in view, not a broken link.
const created = await resendJson("/contact-properties", {
    method: "POST",
    body: JSON.stringify({
        key: FEEDBACK_KEY_PROPERTY,
        type: "string",
        fallback_value: "none",
    }),
});
console.log(
    created.data
        ? "Created contact property"
        : `Contact property not created (${created.error?.message}); assuming it exists`,
);

let after: string | undefined;
let done = 0;
let failed = 0;
do {
    const params = new URLSearchParams({ limit: "100", segment_id: segmentId });
    if (after) params.set("after", after);
    const page = await resendJson<{
        has_more?: boolean;
        data: { id: string; email: string }[];
    }>(`/contacts?${params}`);
    if (!page.data) throw new Error(page.error?.message ?? "List failed");

    for (const contact of page.data.data) {
        try {
            await setFeedbackKey(contact.email);
            done++;
        } catch (error) {
            failed++;
            console.error(`Failed ${contact.id}:`, error);
        }
        // Stay under Resend's per-second API rate limit.
        await new Promise((r) => setTimeout(r, 600));
    }
    after = page.data.has_more ? page.data.data.at(-1)?.id : undefined;
} while (after);

console.log(`Backfilled ${done} contacts, ${failed} failed`);
