import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { SubscribeForm, subscribeProblem } from "./subscribe-form";

const valid = {
    email: "a@b.co",
    events: ["soldout"],
    families: ["cx"],
    datacentres: ["fsn1"],
    turnstileToken: "t",
};

describe("SubscribeForm", () => {
    // Families and datacentres start empty. A disabled button gave no reason,
    // so clicks did nothing; it must stay clickable to show the validation message.
    it("keeps Subscribe clickable before any alert is wired", () => {
        const html = renderToStaticMarkup(createElement(SubscribeForm));
        const button = html.match(/<button type="submit"[^>]*>/)?.[0];
        expect(button).toBeDefined();
        expect(button).not.toMatch(/\sdisabled=/);
    });
});

describe("subscribeProblem", () => {
    it("accepts a complete submission", () => {
        expect(subscribeProblem(valid)).toBeNull();
    });

    it("names the missing selection", () => {
        expect(subscribeProblem({ ...valid, families: [] })).toBe(
            "Pick at least one server family.",
        );
        expect(subscribeProblem({ ...valid, datacentres: [] })).toBe(
            "Pick at least one datacentre.",
        );
    });

    it("rejects a bad email before the bot check", () => {
        expect(
            subscribeProblem({ ...valid, email: "", turnstileToken: null }),
        ).toBe("Enter a valid email address.");
        expect(subscribeProblem({ ...valid, email: "nope" })).toBe(
            "Enter a valid email address.",
        );
    });

    it("asks for the bot check last", () => {
        expect(subscribeProblem({ ...valid, turnstileToken: null })).toBe(
            "Complete the bot check first.",
        );
    });
});
