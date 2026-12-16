import { describe, expect, it } from "vitest";
import { feedbackSchema } from "./feedback";

const valid = { rating: 4, turnstileToken: "t" };

describe("feedbackSchema", () => {
    it("accepts a rating with a known source", () => {
        expect(
            feedbackSchema.parse({ ...valid, from: "snipe_fulfilled" }).from,
        ).toBe("snipe_fulfilled");
    });

    it("drops an unknown source instead of rejecting the feedback", () => {
        const parsed = feedbackSchema.safeParse({ ...valid, from: "spam" });
        expect(parsed.success).toBe(true);
        expect(parsed.data?.from).toBeUndefined();
    });

    it("rejects a rating outside 1-5", () => {
        expect(feedbackSchema.safeParse({ ...valid, rating: 6 }).success).toBe(
            false,
        );
        expect(feedbackSchema.safeParse({ ...valid, rating: 0 }).success).toBe(
            false,
        );
    });

    it("treats a blank note as no note", () => {
        expect(feedbackSchema.parse({ ...valid, note: "   " }).note).toBe(
            undefined,
        );
    });
});
