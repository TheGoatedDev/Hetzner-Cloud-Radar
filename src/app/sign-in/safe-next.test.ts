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
    ])("falls back for %s", (next) => {
        expect(safeNext(next)).toBe("/snipes");
    });
});
