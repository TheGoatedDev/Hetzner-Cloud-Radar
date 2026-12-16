import { beforeEach, describe, expect, it, vi } from "vitest";
import { createTestDb, type TestDb } from "@/lib/db/test-db";
import { getFeedback, saveFeedback } from "@/lib/feedback/store";
import { signEmail } from "@/lib/marketing/unsubscribe-token";

let db: TestDb;
vi.mock("@/lib/db/client", () => ({ getDb: async () => db }));
vi.mock("@/lib/marketing/resend", () => ({
    unsubscribeMarketingContact: vi.fn(async () => {}),
    syncMarketingContact: vi.fn(async () => {}),
}));

const { POST } = await import("./route");

const leave = (body: object) =>
    POST(
        new Request("http://x/api/unsubscribe", {
            method: "POST",
            body: JSON.stringify({
                email: "a@x.co",
                events: [],
                families: [],
                datacentres: [],
                ...body,
            }),
        }),
    );

beforeEach(async () => {
    process.env.UNSUBSCRIBE_SECRET = "test-unsub";
    db = await createTestDb();
    await saveFeedback(db, "a@x.co", { rating: 4, public: true });
});

describe("full unsubscribe and feedback", () => {
    it("keeps the review when the email was typed, not from a signed link", async () => {
        expect((await leave({})).status).toBe(200);
        expect(await getFeedback(db, "a@x.co")).not.toBeNull();
    });

    it("deletes the review for a signed link", async () => {
        await leave({ token: await signEmail("a@x.co") });
        expect(await getFeedback(db, "a@x.co")).toBeNull();
    });
});
