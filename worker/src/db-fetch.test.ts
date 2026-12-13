import { afterEach, expect, mock, test } from "bun:test";
import { freshConnectionFetch } from "./db-fetch";

const realFetch = globalThis.fetch;
afterEach(() => {
    globalThis.fetch = realFetch;
});

test("turns off keep-alive and keeps the caller's options", async () => {
    const spy = mock(async () => new Response("ok"));
    globalThis.fetch = spy as unknown as typeof fetch;
    await freshConnectionFetch("https://db.example/v2/pipeline", {
        method: "POST",
        body: "{}",
    });
    expect(spy).toHaveBeenCalledWith("https://db.example/v2/pipeline", {
        method: "POST",
        body: "{}",
        keepalive: false,
    });
});
