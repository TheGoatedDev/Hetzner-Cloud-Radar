// Test only. hcloud-snipe/testing starts its fake API with Bun.serve; the worker
// runs on Node, so serve it in-process: each fake gets its own origin and fetch
// to that origin calls the handler directly, with no socket.
// shortcut: drop this once hcloud-snipe's fake exports a runtime-neutral handler.

type Handler = (req: Request) => Response | Promise<Response>;

declare global {
    var Bun: {
        serve(options: { port: number; fetch: Handler }): {
            url: URL;
            stop(force?: boolean): void;
        };
    };
}

const handlers = new Map<string, Handler>();
const realFetch = globalThis.fetch;
let next = 0;

globalThis.fetch = (input, init) => {
    const req = new Request(input, init);
    const handler = handlers.get(new URL(req.url).origin);
    return handler ? Promise.resolve(handler(req)) : realFetch(input, init);
};

globalThis.Bun = {
    serve({ fetch }) {
        const url = new URL(`http://fake-hcloud-${next++}.test`);
        handlers.set(url.origin, fetch);
        return { url, stop: () => handlers.delete(url.origin) };
    },
};

export {};
