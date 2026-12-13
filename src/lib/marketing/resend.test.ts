import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@/env", () => ({
    getResendEnv: () => ({ RESEND_API_KEY: "test-key" }),
}));

import {
    getMarketingContactPreferences,
    unsubscribeMarketingContact,
} from "./resend";

function mockFetch(status: number, body: unknown = {}) {
    const fetchMock = vi.fn(
        async () => new Response(JSON.stringify(body), { status }),
    );
    vi.stubGlobal("fetch", fetchMock);
    return fetchMock;
}

afterEach(() => {
    vi.unstubAllGlobals();
});

describe("unsubscribeMarketingContact", () => {
    it("deletes the contact from Resend", async () => {
        const fetchMock = mockFetch(200, { deleted: true });

        await unsubscribeMarketingContact({ email: "a+b@example.com" });

        expect(fetchMock).toHaveBeenCalledTimes(1);
        expect(fetchMock).toHaveBeenCalledWith(
            "https://api.resend.com/contacts/a%2Bb%40example.com",
            expect.objectContaining({ method: "DELETE" }),
        );
    });

    it("treats an already-missing contact as success", async () => {
        mockFetch(404, { message: "Contact not found" });

        await expect(
            unsubscribeMarketingContact({ email: "gone@example.com" }),
        ).resolves.toBeUndefined();
    });

    it("throws on other Resend errors", async () => {
        mockFetch(500, { message: "boom" });

        await expect(
            unsubscribeMarketingContact({ email: "a@example.com" }),
        ).rejects.toThrow("boom");
    });
});

describe("getMarketingContactPreferences", () => {
    it("returns empty preferences for a deleted contact", async () => {
        mockFetch(404, { message: "Contact not found" });

        await expect(
            getMarketingContactPreferences({ email: "gone@example.com" }),
        ).resolves.toEqual({ events: [], families: [], datacentres: [] });
    });
});
