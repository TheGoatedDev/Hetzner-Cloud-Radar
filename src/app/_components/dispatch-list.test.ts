import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { StockEvent } from "@/lib/schema";
import { DispatchList, eventsAfter } from "./dispatch-list";

const event = (iso: string): StockEvent => ({
    id: `${iso}:CX23:NBG1:available:sold-out`,
    serverTypeCode: "CX23",
    startedAt: iso,
    resolvedAt: null,
    durationLabel: "ongoing · 1m",
    scope: "CX23 / NBG1",
    title: "CX23 sold out in NBG1",
    body: "body",
    state: "ongoing-out",
});

const a = event("2026-12-15T10:00:00.000Z");
const b = event("2026-12-10T10:00:00.000Z");
const c = event("2026-11-30T10:00:00.000Z");
const d = event("2026-11-20T10:00:00.000Z");

describe("eventsAfter", () => {
    it("returns the rows after the last shown one", () => {
        expect(eventsAfter([a, b, c, d], b)).toEqual([c, d]);
    });
    it("falls back to older rows when the last shown one is gone", () => {
        // The API was cached at a later poll and `b` aged out of its window.
        expect(eventsAfter([a, c, d], b)).toEqual([c, d]);
    });
    it("returns nothing after the final row", () => {
        expect(eventsAfter([a, b], b)).toEqual([]);
    });
});

describe("DispatchList continuation", () => {
    const html = renderToStaticMarkup(
        createElement(DispatchList, {
            events: [c, d],
            groupByMonth: true,
            asAnchors: true,
            monthCounts: { "2026-11": 5 },
            continuesMonth: "2026-11",
        }),
    );

    it("continues the month without a second header or section id", () => {
        expect(html).not.toContain('id="month-2026-11"');
        expect(html).not.toContain("November 2026");
        expect(html).toContain(`id="${c.id}"`);
    });

    it("uses the full-month total in headers", () => {
        const head = renderToStaticMarkup(
            createElement(DispatchList, {
                events: [c],
                groupByMonth: true,
                monthCounts: { "2026-11": 5 },
            }),
        );
        expect(head).toContain("5 dispatches");
    });
});
