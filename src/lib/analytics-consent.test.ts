import { describe, expect, it } from "vitest";
import { analyticsId } from "./analytics-consent";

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
