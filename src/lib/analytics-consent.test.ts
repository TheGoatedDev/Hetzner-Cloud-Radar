import { describe, expect, it } from "vitest";
import { analyticsId, isAnonId, withAnonId } from "./analytics-consent";

const ANON = "01a2363a-fe4a-7428-8da0-51afc7d173a5";

describe("withAnonId", () => {
    it("adds the anonymous id and keeps the path's own query", () => {
        expect(withAnonId("/snipes", ANON)).toBe(`/snipes?ph_anon=${ANON}`);
        expect(withAnonId("/snipes/new?from=cx23#top", ANON)).toBe(
            `/snipes/new?from=cx23&ph_anon=${ANON}#top`,
        );
    });

    it("leaves the path alone for cookieless or missing ids", () => {
        expect(withAnonId("/snipes", "cookieless_pcLIwJwAZXRwCOfZ4NNmfw")).toBe(
            "/snipes",
        );
        expect(withAnonId("/snipes", null)).toBe("/snipes");
    });
});

describe("isAnonId", () => {
    it("accepts only posthog-js UUID ids", () => {
        expect(isAnonId(ANON)).toBe(true);
        for (const value of [
            "mnxaVU8Ark6w6nGIpRYlVhrmEMMkXega",
            "someone@example.com",
            "server",
            `${ANON}x`,
            null,
        ])
            expect(isAnonId(value)).toBe(false);
    });
});

describe("analyticsId", () => {
    it("attributes to the user only after consent", () => {
        expect(
            analyticsId({ cookie: "a=1; hcr_analytics=granted" }, "u1"),
        ).toBe("u1");
    });

    it("falls back to the aggregate id without consent", () => {
        expect(analyticsId({ cookie: "a=1" }, "u1")).toBe("server");
        expect(analyticsId({ cookie: "hcr_analytics=denied" }, "u1")).toBe(
            "server",
        );
        expect(analyticsId(undefined, "u1")).toBe("server");
    });
});
