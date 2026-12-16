import { beforeEach, describe, expect, it } from "vitest";
import { createTestDb, type TestDb } from "@/lib/db/test-db";
import {
    deleteFeedback,
    feedbackStatus,
    getFeedback,
    moderateFeedback,
    publicReviews,
    reviewStats,
    saveFeedback,
} from "./store";

let db: TestDb;
beforeEach(async () => {
    db = await createTestDb();
});

const input = { rating: 4, note: "Nice", displayName: "Ana", public: true };

describe("feedback store", () => {
    it("keeps one row per email and bumps rev on update", async () => {
        const first = await saveFeedback(db, "A@x.co", input);
        expect(first.previous).toBeNull();
        expect(first.row.rev).toBe(1);

        const second = await saveFeedback(db, "a@x.co", {
            ...input,
            rating: 2,
        });
        expect(second.previous?.rating).toBe(4);
        expect(second.row.id).toBe(first.row.id);
        expect(second.row.rev).toBe(2);
        expect(feedbackStatus(second.row)).toBe("pending");
    });

    it("keeps the approved copy live while a newer revision waits", async () => {
        const { row } = await saveFeedback(db, "a@x.co", input);
        expect(
            await moderateFeedback(db, {
                id: row.id,
                rev: 1,
                action: "approve",
            }),
        ).toBe("approved");
        await saveFeedback(db, "a@x.co", { ...input, note: "Edited" });

        const live = await publicReviews(db);
        expect(live.map((r) => r.note)).toEqual(["Nice"]);
        const current = await getFeedback(db, "a@x.co");
        expect(current && feedbackStatus(current)).toBe("pending");
    });

    it("refuses a link made for an older revision", async () => {
        const { row } = await saveFeedback(db, "a@x.co", input);
        await saveFeedback(db, "a@x.co", { ...input, note: "Edited" });
        expect(
            await moderateFeedback(db, {
                id: row.id,
                rev: 1,
                action: "approve",
            }),
        ).toBe("stale");
        expect(await publicReviews(db)).toEqual([]);
    });

    it("hides a published review as soon as public is unticked", async () => {
        const { row } = await saveFeedback(db, "a@x.co", input);
        await moderateFeedback(db, { id: row.id, rev: 1, action: "approve" });
        await saveFeedback(db, "a@x.co", { ...input, public: false });
        expect(await publicReviews(db)).toEqual([]);
    });

    it("marks a rejected revision not published", async () => {
        const { row } = await saveFeedback(db, "a@x.co", input);
        await moderateFeedback(db, { id: row.id, rev: 1, action: "reject" });
        const current = await getFeedback(db, "a@x.co");
        expect(current && feedbackStatus(current)).toBe("not_published");
        expect(await publicReviews(db)).toEqual([]);
    });

    it("averages every rating, private ones too", async () => {
        await saveFeedback(db, "a@x.co", { ...input, rating: 5 });
        await saveFeedback(db, "b@x.co", {
            ...input,
            rating: 2,
            public: false,
        });
        expect(await reviewStats(db)).toEqual({ average: 3.5, total: 2 });
    });

    it("deletes the row", async () => {
        await saveFeedback(db, "a@x.co", input);
        await deleteFeedback(db, "A@X.co");
        expect(await getFeedback(db, "a@x.co")).toBeNull();
    });
});
