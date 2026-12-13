import { describe, expect, it } from "vitest";
import { alertsSummary } from "./unsubscribe-form";

describe("alertsSummary", () => {
    it("multiplies the ticked groups", () => {
        expect(alertsSummary(2, 1, 2)).toEqual({
            count: 4,
            line: "2 events × 1 family × 2 datacentres",
        });
    });

    it("is zero when any group is empty", () => {
        expect(alertsSummary(2, 0, 6).count).toBe(0);
    });
});
