import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh() {} }) }));
const { ConnectionList } = await import("./connection-list");

const connection = (purgedAt: string | null) => ({
    id: "c1",
    name: "lab",
    tokenHint: "WXYZ",
    createdAt: "2026-12-13T00:00:00Z",
    purgedAt,
});

describe("ConnectionList", () => {
    it("offers Reconnect for a purged connection", () => {
        const html = renderToStaticMarkup(
            createElement(ConnectionList, {
                connections: [connection("2026-12-20T00:00:00Z")],
            }),
        );
        expect(html).toContain("Token deleted after 7 idle days.");
        expect(html).toContain(">Reconnect</button>");
    });

    it("offers Replace token for a live connection", () => {
        const html = renderToStaticMarkup(
            createElement(ConnectionList, { connections: [connection(null)] }),
        );
        expect(html).toContain(">Replace token</button>");
    });
});
