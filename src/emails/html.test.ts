import { beforeAll, describe, expect, it } from "vitest";
import { verifyFeedbackKey } from "@/lib/feedback/token";
import {
    noticeHtml,
    restockHtml,
    reviewsBlock,
    subscriptionConfirmationHtml,
} from "./html";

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

describe("reviewsBlock", () => {
    const review = (note: string, name: string | null = null) => ({
        id: note,
        rating: 4,
        note,
        name,
        approvedAt: new Date(),
    });

    it("stays empty below three approved reviews", () => {
        expect(reviewsBlock([review("a"), review("b")])).toBe("");
    });

    it("shows three, escaped, with long notes cut", () => {
        const html = reviewsBlock([
            review("<b>bold</b>", "Sam"),
            review("x".repeat(500)),
            review("c"),
            review("fourth"),
        ]);
        expect(html).toContain("&lt;b&gt;bold&lt;/b&gt;");
        expect(html).not.toContain("<b>bold");
        expect(html).toContain(`${"x".repeat(199)}…`);
        expect(html).not.toContain("fourth");
        expect(html).toContain("Anonymous");
        expect(html).toContain("/reviews");
    });
});
