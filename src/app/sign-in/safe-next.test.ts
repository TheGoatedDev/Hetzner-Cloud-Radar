import { describe, expect, it } from "vitest";
import { safeNext } from "./safe-next";

describe("safeNext", () => {
    it("keeps same-site paths", () => {
        expect(safeNext("/snipes/new?target=cx23@fsn1")).toBe(
            "/snipes/new?target=cx23@fsn1",
        );
    });
    it.each([
        undefined,
        "",
        "https://evil.example",
        "//evil.example",
        "/\\evil.example",
        // A decoded %09 or %0A: URL parsing strips it, leaving //evil.example.
        "/\t/evil.example",
        "/\n/evil.example",
        // Repeated ?next= arrives as an array.
        ["/snipes", "/account"],
    ])("falls back for %s", (next) => {
        expect(safeNext(next)).toBe("/snipes");
    });
});
