import { beforeEach, describe, expect, it, vi } from "vitest";

const session = vi.hoisted(() => ({ email: null as string | null }));
const resend = vi.hoisted(() => ({
    syncMarketingContact: vi.fn(),
    unsubscribeMarketingContact: vi.fn(),
}));
vi.mock("@/lib/auth/session", () => ({
    sessionEmail: async () => session.email,
}));
vi.mock("@/lib/marketing/resend", () => resend);
const feedback = vi.hoisted(() => ({ deleteFeedback: vi.fn() }));
vi.mock("@/lib/feedback/store", () => feedback);
vi.mock("@/lib/db/client", () => ({ getDb: async () => ({}) }));
vi.mock("@/lib/marketing/unsubscribe-token", () => ({
    verifyEmailToken: async (email: string, token: string) =>
        token === `ok:${email}`,
}));

const unsubscribe = async (body: object) => {
    const { POST } = await import("./route");
    return POST(
        new Request("http://radar.test/api/unsubscribe", {
            method: "POST",
            body: JSON.stringify({
                email: "Owner@Example.com",
                events: [],
                families: [],
                datacentres: [],
                ...body,
            }),
        }),
    );
};

describe("POST /api/unsubscribe", () => {
    beforeEach(() => {
        session.email = null;
        vi.clearAllMocks();
    });

    it("refuses an address without a token or a matching session", async () => {
        expect((await unsubscribe({})).status).toBe(403);
        expect((await unsubscribe({ token: "forged" })).status).toBe(403);
        session.email = "someone-else@example.com";
        expect((await unsubscribe({})).status).toBe(403);
        expect(resend.unsubscribeMarketingContact).not.toHaveBeenCalled();
        expect(feedback.deleteFeedback).not.toHaveBeenCalled();
    });

    it("accepts a valid token for the address", async () => {
        const response = await unsubscribe({ token: "ok:owner@example.com" });
        expect(response.status).toBe(200);
        expect(resend.unsubscribeMarketingContact).toHaveBeenCalledWith({
            email: "owner@example.com",
        });
        expect(feedback.deleteFeedback).toHaveBeenCalledWith(
            {},
            "owner@example.com",
        );
    });

    it("accepts the signed-in owner of the address", async () => {
        session.email = "owner@example.com";
        expect((await unsubscribe({})).status).toBe(200);
    });
});
