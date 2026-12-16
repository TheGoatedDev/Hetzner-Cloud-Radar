import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ReviewsPanel } from "./reviews-panel";

const review = (id: string) => ({
    id,
    rating: 5,
    note: `Quote ${id}`,
    name: null,
    approvedAt: new Date(),
});

const render = (n: number) =>
    renderToStaticMarkup(
        createElement(ReviewsPanel, {
            summary: {
                average: 4.5,
                total: 10,
                reviews: Array.from({ length: n }, (_, i) => review(`r${i}`)),
            },
        }),
    );

describe("ReviewsPanel", () => {
    it("stays hidden below three approved reviews", () => {
        expect(render(2)).toBe("");
    });

    it("shows the average and quotes from three", () => {
        const html = render(3);
        expect(html).toContain("4.5");
        expect(html).toContain("Quote r2");
        expect(html).toContain("Anonymous");
    });
});
