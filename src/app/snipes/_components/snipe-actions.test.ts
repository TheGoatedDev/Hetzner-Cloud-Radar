import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh() {} }) }));
const { SnipeActions } = await import("./snipe-actions");

const render = (status: "watching" | "invalid" | "paused", dryRun: boolean) =>
    renderToStaticMarkup(
        createElement(SnipeActions, { id: "s1", name: "web", status, dryRun }),
    );

describe("SnipeActions", () => {
    it("offers Go live only on a snipe the worker is running", () => {
        expect(render("watching", true)).toContain("Go live");
        expect(render("invalid", true)).not.toContain("Go live");
        expect(render("paused", true)).not.toContain("Go live");
        expect(render("invalid", true)).toContain("Check again");
    });

    it("names the snipe in each button so a list of buttons stays unambiguous", () => {
        const html = render("watching", false);
        expect(html).toContain('Cancel snipe<span class="sr-only"> web</span>');
        expect(html).toContain(
            'Switch to dry run<span class="sr-only"> for web</span>',
        );
    });

    it("confirms going live in a modal dialog named for the snipe", () => {
        const html = render("watching", true);
        expect(html).toContain('aria-haspopup="dialog"');
        expect(html).toMatch(/<dialog[^>]*aria-labelledby="[^"]+"/);
        expect(html).toContain("Go live with web?");
        expect(render("watching", false)).not.toContain("<dialog");
    });
});
