import { describe, expect, it } from "vitest";
import type { Family } from "@/lib/schema";
import { tallyByDc } from "./availability-matrix";

const family: Family = {
    id: "cx",
    label: "CX",
    kicker: "Shared Intel",
    blurb: "",
    types: [
        {
            code: "CX23",
            cores: 2,
            ram: 4,
            disk: 40,
            stock: {
                NBG1: "sold-out",
                FSN1: "available",
                HEL1: "limited",
                ASH: "not-offered",
                HIL: "unknown",
                SIN: "sold-out",
            },
        },
    ],
} as Family;

describe("tallyByDc", () => {
    it("counts sold-out against offered pairs, leaving out not-offered and unknown", () => {
        const t = tallyByDc([family]);
        expect(t.NBG1).toEqual({ soldOut: 1, offered: 1 });
        expect(t.HEL1).toEqual({ soldOut: 0, offered: 1 });
        expect(t.ASH).toEqual({ soldOut: 0, offered: 0 });
        expect(t.HIL).toEqual({ soldOut: 0, offered: 0 });
    });
});
