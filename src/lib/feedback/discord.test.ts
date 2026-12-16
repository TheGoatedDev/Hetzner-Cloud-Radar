import { beforeAll, describe, expect, it } from "vitest";
import { feedbackDiscordContent } from "./discord";
import type { FeedbackRow } from "./store";
import { verifyModeration } from "./token";

beforeAll(() => {
    process.env.FEEDBACK_JWT_SECRET = "test-secret-test-secret-test-secret";
});

const row: FeedbackRow = {
    id: "r1",
    email: "a@x.co",
    rating: 4,
    note: "Nice",
    displayName: null,
    public: false,
    rev: 2,
    lastFrom: "restock",
    serverType: "cx22",
    region: "fsn1",
    approvedRev: null,
    rejectedRev: null,
    publishedRating: null,
    publishedNote: null,
    publishedName: null,
    approvedAt: null,
    createdAt: new Date(),
    updatedAt: new Date(),
};

describe("feedbackDiscordContent", () => {
    it("has no moderation links for a private review", async () => {
        const text = await feedbackDiscordContent(row, null);
        expect(text).toContain("New feedback");
        expect(text).toContain("restock (cx22 in fsn1)");
        expect(text).not.toContain("Approve");
    });

    it("links approve and reject for the current revision when public", async () => {
        const text = await feedbackDiscordContent(
            { ...row, public: true },
            { ...row, rating: 2 },
        );
        expect(text).toContain("Feedback updated");
        expect(text).toContain("★★☆☆☆ → ★★★★☆");
        const token = text.match(/moderate\?t=([\w.-]+)/)?.[1];
        expect(await verifyModeration(token)).toEqual({
            id: "r1",
            rev: 2,
            action: "approve",
        });
    });
});
