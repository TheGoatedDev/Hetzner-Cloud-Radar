import { describe, expect, it } from "vitest";
import { snipeGroup } from "./status";

describe("snipeGroup", () => {
    it("puts snipes that need the user first, then running, then finished", () => {
        expect(snipeGroup("invalid")).toBe("attention");
        expect(snipeGroup("paused")).toBe("attention");
        expect(snipeGroup("checking")).toBe("running");
        expect(snipeGroup("watching")).toBe("running");
        expect(snipeGroup("fulfilled")).toBe("done");
        expect(snipeGroup("cancelled")).toBe("done");
    });
});
