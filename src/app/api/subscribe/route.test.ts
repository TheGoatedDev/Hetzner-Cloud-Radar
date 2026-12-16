import { beforeEach, describe, expect, it, vi } from "vitest";

const resend = vi.hoisted(() => ({
    getMarketingContactPreferences: vi.fn(),
    syncMarketingContact: vi.fn(),
}));
vi.mock("@/lib/marketing/resend", () => resend);
vi.mock("@/lib/marketing/subscription-email", () => ({
    sendSubscriptionConfirmationEmail: async () => ({ sent: false }),
}));
vi.mock("@/lib/turnstile", () => ({ verifyTurnstileToken: async () => true }));

const subscribe = async () => {
    const { POST } = await import("./route");
    return POST(
        new Request("http://radar.test/api/subscribe", {
            method: "POST",
            body: JSON.stringify({
                email: "Owner@Example.com",
                events: ["restock"],
                families: ["cax"],
                datacentres: ["HEL1"],
                turnstileToken: "t",
            }),
        }),
    );
};

describe("POST /api/subscribe", () => {
    beforeEach(() => vi.clearAllMocks());

    it("adds to an existing contact's alerts instead of replacing them", async () => {
        resend.getMarketingContactPreferences.mockResolvedValue({
            events: ["soldout"],
            families: ["cx"],
            datacentres: ["FSN1"],
        });
        const response = await subscribe();
        expect(response.status).toBe(200);
        expect(resend.syncMarketingContact).toHaveBeenCalledWith({
            email: "owner@example.com",
            preferences: {
                events: ["soldout", "restock"],
                families: ["cx", "cax"],
                datacentres: expect.arrayContaining(["FSN1", "HEL1"]),
            },
        });
        // The reply must not reveal the address's existing alerts.
        expect(await response.json()).toEqual({
            ok: true,
            email: "owner@example.com",
        });
    });

    it("subscribes a new contact to exactly what was picked", async () => {
        resend.getMarketingContactPreferences.mockResolvedValue({
            events: [],
            families: [],
            datacentres: [],
        });
        await subscribe();
        expect(resend.syncMarketingContact).toHaveBeenCalledWith({
            email: "owner@example.com",
            preferences: {
                events: ["restock"],
                families: ["cax"],
                datacentres: ["HEL1"],
            },
        });
    });
});
