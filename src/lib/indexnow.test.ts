import { afterEach, describe, expect, it, vi } from "vitest";
import { indexNowUrls, submitIndexNow } from "@/lib/indexnow";
import { SITE_URL } from "@/lib/site";

afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
});

describe("indexNowUrls", () => {
    it("is empty when nothing changed", () => {
        expect(indexNowUrls([])).toEqual([]);
    });

    it("lists home, dispatches and each changed server once", () => {
        expect(indexNowUrls(["CX22", "CX22", "AX41"])).toEqual([
            SITE_URL,
            `${SITE_URL}/dispatches`,
            `${SITE_URL}/servers/cx22`,
            `${SITE_URL}/servers/ax41`,
        ]);
    });
});

describe("submitIndexNow", () => {
    it("skips without a key", async () => {
        const fetchMock = vi.fn();
        vi.stubGlobal("fetch", fetchMock);
        expect(await submitIndexNow([SITE_URL])).toMatchObject({
            skipped: true,
        });
        expect(fetchMock).not.toHaveBeenCalled();
    });

    it("posts host, key, keyLocation and urls", async () => {
        vi.stubEnv("INDEXNOW_KEY", "abc123");
        const fetchMock = vi
            .fn()
            .mockResolvedValue(new Response(null, { status: 202 }));
        vi.stubGlobal("fetch", fetchMock);

        expect(await submitIndexNow([SITE_URL])).toEqual({
            submitted: 1,
            status: 202,
        });
        const [url, init] = fetchMock.mock.calls[0];
        expect(url).toBe("https://api.indexnow.org/indexnow");
        expect(JSON.parse(init.body)).toEqual({
            host: new URL(SITE_URL).host,
            key: "abc123",
            keyLocation: `${SITE_URL}/indexnow-key.txt`,
            urlList: [SITE_URL],
        });
    });

    it("swallows network errors", async () => {
        vi.stubEnv("INDEXNOW_KEY", "abc123");
        vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("down")));
        expect(await submitIndexNow([SITE_URL])).toEqual({
            submitted: 0,
            error: "down",
        });
    });
});
