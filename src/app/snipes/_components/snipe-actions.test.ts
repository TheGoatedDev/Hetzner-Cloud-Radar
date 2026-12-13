import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh() {} }) }));
const { SnipeActions } = await import("./snipe-actions");

const render = (status: "watching" | "invalid" | "paused", dryRun: boolean) =>
    renderToStaticMarkup(
        createElement(SnipeActions, { id: "s1", status, dryRun }),
    );

describe("SnipeActions", () => {
    it("offers Go live only on a snipe the worker is running", () => {
        expect(render("watching", true)).toContain("Go live");
        expect(render("invalid", true)).not.toContain("Go live");
        expect(render("paused", true)).not.toContain("Go live");
        expect(render("invalid", true)).toContain("Check again");
    });
});
