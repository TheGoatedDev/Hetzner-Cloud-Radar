import { describe, expect, it } from "vitest";
import {
    buildCalendar,
    computeDcStats,
    readServerTypeDetails,
    type ServerDetail,
} from "@/lib/availability/server-detail";
import { DCS, type Stock } from "@/lib/schema";
import { renderLlmsFullTxt, renderLlmsTxt, renderServerMd } from "./pages";

const start = new Date("2026-01-01T00:00:00Z");
const end = new Date("2026-03-01T00:00:00Z");

const detail: ServerDetail = {
    code: "CX23",
    family: { id: "cx", label: "CX", kicker: "Shared Intel" },
    cores: 2,
    memoryGb: 4,
    diskGb: 40,
    architecture: "x86",
    details: readServerTypeDetails({
        cpu_type: "shared",
        storage_type: "local",
        prices: [
            {
                location: "fsn1",
                price_monthly: { gross: "4.5" },
                price_hourly: { gross: "0.0072" },
                included_traffic: 21990232555520,
            },
        ],
    }),
    current: Object.fromEntries(
        DCS.map((dc) => [
            dc,
            {
                stock: dc === "FSN1" ? "sold-out" : "available",
                observedAt: null,
            },
        ]),
    ) as ServerDetail["current"],
    latestPollAt: end.toISOString(),
    dcs: [...DCS],
    calendar: buildCalendar(
        [
            {
                dateUtc: "2026-03-01",
                locationCode: "FSN1",
                sawAvailable: false,
                sawSoldOut: true,
            },
        ],
        "2026-03-01",
    ),
    stats: DCS.map((dc) =>
        computeDcStats(
            dc,
            [
                {
                    observedAt: "2026-02-28T00:00:00Z",
                    locationCode: "FSN1",
                    baseStatus: "sold-out",
                    prevStatus: "available",
                },
            ],
            "available",
            start,
            end,
        ),
    ),
    events: [],
};

describe("renderServerMd", () => {
    it("renders specs, prices, calendar, stats and empty events", () => {
        const md = renderServerMd(detail, "2026-03-01 00:00:00 UTC");

        expect(md).toContain("# CX23");
        expect(md).toContain(
            "CX · Shared Intel. 2 vCPU · 4 GB RAM · 40 GB disk. Architecture x86, CPU shared, storage local.",
        );
        expect(md).toContain("| FSN1 | Sold out | 4.50 | 0.0072 | 20 TB |");
        expect(md).toContain("| NBG1 | Available | - | - | - |");
        expect(md).toContain("- FSN1: 1 sold out, 59 unknown");
        expect(md).toContain(
            "| FSN1 | 98.3% | 1 (now) | 1d 0h | 1d 0h | 2026-02-28 |",
        );
        expect(md).toContain("No stock changes for CX23 in the last 60 days.");
    });
});

describe("renderLlmsTxt", () => {
    it("lists pages and every server type with its stock", () => {
        const stock = Object.fromEntries(
            DCS.map((dc) => [dc, "not-offered"]),
        ) as Record<(typeof DCS)[number], Stock>;
        const txt = renderLlmsTxt({
            families: [
                {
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
                                ...stock,
                                NBG1: "available",
                                FSN1: "available",
                                HEL1: "sold-out",
                            },
                        },
                        { code: "CX99", cores: 1, ram: 1, disk: 1, stock },
                    ],
                },
            ],
            observedAt: "2026-03-01 00:00 UTC",
            observedDate: "2026-03-01",
            pollCadence: "20 minutes",
            topLine: { state: "available", line: "Mostly available." },
            events: [],
            supplyHistory: [],
            usingFallback: false,
        });

        expect(txt.startsWith("# Hetzner Cloud Radar\n\n> ")).toBe(true);
        expect(txt).toContain("/md/methodology)");
        expect(txt).toContain("/snipes): sign in");
        expect(txt).toContain("(https://github.com/TheGoatedDev/hcloud-snipe)");
        expect(txt).toContain("## CX servers (Shared Intel)");
        expect(txt).toContain(
            "/md/servers/cx23): 2 vCPU, 4 GB RAM, 40 GB disk. Available: NBG1, FSN1. Sold out: HEL1",
        );
        expect(txt).toContain(
            "/md/servers/cx99): 1 vCPU, 1 GB RAM, 1 GB disk. Not offered anywhere",
        );
    });
});

describe("renderLlmsFullTxt", () => {
    it("drops frontmatter and separates pages", () => {
        expect(renderLlmsFullTxt(["---\ntitle: A\n---\n# A\n", "# B\n"])).toBe(
            "# A\n\n---\n\n# B\n",
        );
    });
});
