import { SignJWT } from "jose";
import { beforeAll, describe, expect, it } from "vitest";
import {
    signFeedbackKey,
    signModeration,
    verifyFeedbackKey,
    verifyModeration,
} from "./token";

beforeAll(() => {
    process.env.FEEDBACK_JWT_SECRET = "test-secret-test-secret-test-secret";
});

describe("feedback tokens", () => {
    it("round-trips an email key, lowercased", async () => {
        const key = await signFeedbackKey("A+b@X.co");
        expect(key).toMatch(/^[\w-]+\.[\w-]+\.[\w-]+$/); // URL-safe as is
        expect(await verifyFeedbackKey(key)).toBe("a+b@x.co");
    });

    it("rejects a key signed with another secret", async () => {
        const forged = await new SignJWT({})
            .setProtectedHeader({ alg: "HS256" })
            .setSubject("victim@x.co")
            .setAudience("feedback")
            .sign(new TextEncoder().encode("other-secret"));
        expect(await verifyFeedbackKey(forged)).toBeNull();
    });

    it("does not accept a moderation token as an email key, or the reverse", async () => {
        const mod = await signModeration({
            id: "r1",
            rev: 2,
            action: "approve",
        });
        expect(await verifyFeedbackKey(mod)).toBeNull();
        expect(
            await verifyModeration(await signFeedbackKey("a@x.co")),
        ).toBeNull();
        expect(await verifyModeration(mod)).toEqual({
            id: "r1",
            rev: 2,
            action: "approve",
        });
    });
});
