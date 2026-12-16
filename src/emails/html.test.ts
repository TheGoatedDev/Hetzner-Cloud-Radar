import { beforeAll, describe, expect, it } from "vitest";
import { verifyFeedbackKey } from "@/lib/feedback/token";
import { noticeHtml, restockHtml, subscriptionConfirmationHtml } from "./html";

beforeAll(() => {
    process.env.FEEDBACK_JWT_SECRET = "test-secret-test-secret-test-secret";
    process.env.UNSUBSCRIBE_SECRET = "test-unsub";
});

const keyFrom = (html: string, from: string) =>
    html.match(new RegExp(`/feedback\\?from=${from}[^"]*&key=([^"&]+)`))?.[1];

describe("feedback links in email", () => {
    it("restock broadcast uses the contact merge tag, with type and region", async () => {
        const html = await restockHtml({
            serverType: "CX22",
            serverSpec: "2 vCPU",
            region: "FSN1",
            regionCity: "Falkenstein",
            observedAt: "now",
            durationLabel: "2 days",
        });
        expect(html).toContain(
            "/feedback?from=restock&type=cx22&region=fsn1&key={{{contact.feedback_key}}}",
        );
        expect(html).toContain(
            "/feedback?from=dispatch_footer&key={{{contact.feedback_key}}}",
        );
    });

    it("signs the key when the recipient is known", async () => {
        const html = await subscriptionConfirmationHtml({
            email: "a+b@x.co",
            eventCopy: "x",
            subscribedTo: "y",
        });
        expect(await verifyFeedbackKey(keyFrom(html, "dispatch_footer"))).toBe(
            "a+b@x.co",
        );
    });

    it("adds the ask to snipe-fulfilled mail only, and no footer link to transactional mail", async () => {
        const base = {
            subject: "s",
            intro: "i",
            action: "a",
            url: "https://x",
        };
        const fulfilled = await noticeHtml({ ...base, feedbackFor: "a@x.co" });
        expect(
            await verifyFeedbackKey(keyFrom(fulfilled, "snipe_fulfilled")),
        ).toBe("a@x.co");
        const other = await noticeHtml(base);
        expect(other).not.toContain("/feedback");
    });
});
