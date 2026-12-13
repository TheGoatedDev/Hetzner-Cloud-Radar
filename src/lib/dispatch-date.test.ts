import { describe, expect, it } from "vitest";
import { dispatchDate, type StockEvent } from "./schema";

const event = (id: string) => ({ id }) as StockEvent;

describe("dispatchDate", () => {
    it("reads the ISO timestamp that prefixes the dispatch id", () => {
        const d = dispatchDate(
            event("2026-12-13T10:20:00.000Z:CX23:FSN1:sold-out:available"),
        );
        expect(d?.toISOString()).toBe("2026-12-13T10:20:00.000Z");
    });

    it("returns null for an id without a timestamp", () => {
        expect(dispatchDate(event("seed-1"))).toBeNull();
    });
});
