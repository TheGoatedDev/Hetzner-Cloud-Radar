import { afterEach, describe, expect, it, vi } from "vitest";
import { sendAuthEmail } from "./email";

const input = {
    to: "a@example.com",
    subject: "Sign in",
    action: "Sign in",
    intro: "Here is your link.",
    url: "https://hetzner.thegoated.dev/api/auth/magic-link/verify?token=secret",
};

afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
});

describe("sendAuthEmail without Resend", () => {
    it("never logs the sign-in link in production", async () => {
        vi.stubEnv("RESEND_API_KEY", "");
        vi.stubEnv("NODE_ENV", "production");
        const log = vi.spyOn(console, "info").mockImplementation(() => {});
        await expect(sendAuthEmail(input)).rejects.toThrow(/RESEND_API_KEY/);
        expect(log).not.toHaveBeenCalled();
    });

    it("prints the link in local development", async () => {
        vi.stubEnv("RESEND_API_KEY", "");
        vi.stubEnv("NODE_ENV", "development");
        const log = vi.spyOn(console, "info").mockImplementation(() => {});
        await sendAuthEmail(input);
        expect(log).toHaveBeenCalledWith(expect.stringContaining(input.url));
    });
});
