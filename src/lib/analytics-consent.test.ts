import { describe, expect, it } from "vitest";
import {
    ANON_ID_STORAGE_KEY,
    analyticsId,
    claimAnonId,
    isAnonId,
    withAnonId,
} from "./analytics-consent";

const ANON = "01a2363a-fe4a-7428-8da0-51afc7d173a5";

function memoryStore(initial?: string) {
    const map = new Map<string, string>();
    if (initial) map.set(ANON_ID_STORAGE_KEY, initial);
    return {
        getItem: (k: string) => map.get(k) ?? null,
        setItem: (k: string, v: string) => void map.set(k, v),
        removeItem: (k: string) => void map.delete(k),
        peek: () => map.get(ANON_ID_STORAGE_KEY),
    };
}

describe("claimAnonId", () => {
    it("binds the id to the first user and keeps it until consent", () => {
        const store = memoryStore(ANON);
        expect(claimAnonId(store, "userA", false)).toBe(ANON);
        expect(store.peek()).toBe(`userA ${ANON}`);
        expect(claimAnonId(store, "userA", true)).toBe(ANON);
        expect(store.peek()).toBeUndefined();
    });

    it("never hands another account's id to a later sign-in in the tab", () => {
        const store = memoryStore(ANON);
        claimAnonId(store, "userA", false);
        expect(claimAnonId(store, "userB", true)).toBeNull();
        expect(store.peek()).toBeUndefined();
    });

    it("drops ids that are not posthog-js anonymous ids", () => {
        expect(claimAnonId(memoryStore("server"), "userA", true)).toBeNull();
        expect(claimAnonId(memoryStore(), "userA", true)).toBeNull();
    });
});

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
