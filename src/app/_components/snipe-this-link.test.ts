import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { SnipeThisLink } from "./snipe-this-link";

const render = (stock: "sold-out" | "available" | "unknown") =>
    renderToStaticMarkup(
        createElement(SnipeThisLink, {
            type: "cx23",
            dc: "FSN1",
            stock,
            source: "popover",
        }),
    );

describe("SnipeThisLink", () => {
    it("links a sold-out cell to a prefilled snipe", () => {
        expect(render("sold-out")).toContain(
            'href="/snipes/new?target=cx23%40fsn1"',
        );
    });
    it("renders nothing when the type is in stock or unknown", () => {
        expect(render("available")).toBe("");
        expect(render("unknown")).toBe("");
    });
});
