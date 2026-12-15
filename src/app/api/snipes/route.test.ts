import { describe, expect, it, vi } from "vitest";

const captureServer = vi.fn();
vi.mock("@/lib/posthog-server", () => ({ captureServer }));
vi.mock("@/lib/auth/session", () => ({
    sessionUserId: async () => "u1",
    unauthorized: () => new Response(null, { status: 401 }),
}));
vi.mock("@/lib/snipes/snipes", () => ({
    createSnipe: async () => ({ ok: true, id: "s1" }),
}));

describe("POST /api/snipes", () => {
    it("sends the targets and their server types on snipe_created", async () => {
        const { POST } = await import("./route");
        const response = await POST(
            new Request("http://radar.test/api/snipes", {
                method: "POST",
                body: JSON.stringify({
                    target: [" CX23@FSN1", "cx23@nbg1", "cax11@hel1"],
                    count: 1,
                }),
            }),
        );
        expect(response.status).toBe(201);
        expect(captureServer).toHaveBeenCalledWith(
            "snipe_created",
            expect.objectContaining({
                candidates: 3,
                targets: ["cx23@fsn1", "cx23@nbg1", "cax11@hel1"],
                server_types: ["cx23", "cax11"],
                dry_run: false,
            }),
            expect.anything(),
        );
    });
});
