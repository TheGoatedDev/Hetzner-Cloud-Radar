import { describe, expect, it } from "vitest";
import { headline } from "./right-now";

const base = {
    tracked: 0,
    available: 0,
    limited: 0,
    soldOut: 0,
    notOffered: 0,
    unknown: 0,
};

describe("headline", () => {
    it("reports no poll only when no poll has succeeded", () => {
        expect(headline({ ...base, unknown: 6, tracked: 6 }, true).rest).toBe(
            "No successful poll yet",
        );
    });

    it("does not claim no poll when some cells are unknown after a poll", () => {
        const h = headline(
            { ...base, available: 10, unknown: 3, tracked: 13 },
            false,
        );
        expect(h.rest).not.toBe("No successful poll yet");
        expect(h.rest).toContain("3");
    });

    it("leaves unknown cells out of the offered denominator", () => {
        const h = headline(
            { ...base, soldOut: 1, available: 5, unknown: 6, tracked: 12 },
            false,
        );
        expect(h.lead).toBe("1");
        expect(h.rest).toBe(" of 6 offered pairs sold out");
    });
});
