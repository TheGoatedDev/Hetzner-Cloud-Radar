// Seeds the local Postgres with a realistic snapshot for design work (no Hetzner token needed).
// Usage: pnpm db:up && pnpm db:seed
import { drizzle } from "drizzle-orm/postgres-js";
import { migrate } from "drizzle-orm/postgres-js/migrator";
import postgres from "postgres";

const url = process.env.DATABASE_URL;
const host = url && new URL(url).hostname;
if (host !== "localhost" && host !== "127.0.0.1") {
    console.error("seed-local only runs against a localhost database");
    process.exit(1);
}
const db = postgres(url, { max: 1, onnotice: () => {} });
await migrate(drizzle(db), { migrationsFolder: "drizzle" });

const DCS = ["NBG1", "FSN1", "HEL1", "ASH", "HIL", "SIN"];
const LOC = {
    NBG1: ["nbg1", "Nuremberg", "DE", "eu-central"],
    FSN1: ["fsn1", "Falkenstein", "DE", "eu-central"],
    HEL1: ["hel1", "Helsinki", "FI", "eu-central"],
    ASH: ["ash", "Ashburn", "US", "us-east"],
    HIL: ["hil", "Hillsboro", "US", "us-west"],
    SIN: ["sin", "Singapore", "SG", "ap-southeast"],
};
const EU = "sss---";
const TYPES = [
    [
        "cx",
        "x86",
        [
            ["CX23", 2, 4, 40, EU],
            ["CX33", 4, 8, 80, EU],
            ["CX43", 8, 16, 160, EU],
            ["CX53", 16, 32, 320, EU],
        ],
    ],
    [
        "cax",
        "arm",
        [
            ["CAX11", 2, 4, 40, EU],
            ["CAX21", 4, 8, 80, EU],
            ["CAX31", 8, 16, 160, EU],
            ["CAX41", 16, 32, 320, EU],
        ],
    ],
    [
        "cpx",
        "x86",
        [
            ["CPX02", 1, 1, 20, "aaa--a"],
            ["CPX11", 2, 2, 40, "sssaas"],
            ["CPX12", 1, 2, 40, "aaa--a"],
            ["CPX21", 3, 4, 80, "sssaas"],
            ["CPX22", 2, 4, 80, "aaa--a"],
            ["CPX31", 4, 8, 160, "sssaas"],
            ["CPX32", 4, 8, 160, "aaa--a"],
            ["CPX41", 8, 16, 240, "lssaas"],
            ["CPX42", 8, 16, 320, "aaa--a"],
            ["CPX51", 16, 32, 360, "sssaas"],
            ["CPX52", 12, 24, 480, "aaa--a"],
            ["CPX62", 16, 32, 640, "aaa--u"],
        ],
    ],
    [
        "ccx",
        "x86",
        [
            ["CCX13", 2, 8, 80, "aaaaaa"],
            ["CCX23", 4, 16, 160, "aaaaaa"],
            ["CCX33", 8, 32, 240, "aaaaaa"],
            ["CCX43", 16, 64, 360, "aaaaaa"],
            ["CCX53", 32, 128, 600, "aaaaaa"],
            ["CCX63", 48, 192, 960, "aaaaaa"],
        ],
    ],
];
const STATE = {
    a: "available",
    s: "sold-out",
    "-": "not-offered",
    l: "limited",
    u: "unknown",
};
const BASE = {
    a: "available",
    s: "sold-out",
    "-": "not-offered",
    l: "available",
    u: "unknown",
};

const now = new Date();
now.setUTCMinutes(Math.floor(now.getUTCMinutes() / 20) * 20, 0, 0);
const iso = (d) => d.toISOString();
const ago = (min) => iso(new Date(now.getTime() - min * 60_000));

const stmts = [
    "DELETE FROM stock_events",
    "DELETE FROM availability_current",
    "DELETE FROM daily_supply_by_family",
    "DELETE FROM poll_runs",
    "DELETE FROM daily_availability_state",
    "DELETE FROM server_types",
    "DELETE FROM locations",
].map((sql) => ({ sql, args: [] }));
for (const dc of DCS) {
    const [api, city, country, zone] = LOC[dc];
    stmts.push({
        sql: "INSERT INTO locations VALUES (?,?,?,?,?,?)",
        args: [dc, api, city, country, zone, "{}"],
    });
}
let id = 1;
for (const [family, arch, types] of TYPES) {
    for (const [code, cores, mem, disk, states] of types) {
        stmts.push({
            sql: "INSERT INTO server_types VALUES (?,?,?,?,?,?,?,?)",
            args: [code, id++, family, cores, mem, disk, arch, "{}"],
        });
        DCS.forEach((dc, i) => {
            const c = states[i];
            stmts.push({
                sql: "INSERT INTO availability_current VALUES (?,?,?,?,?,?,?)",
                args: [
                    code,
                    dc,
                    ago(0),
                    BASE[c],
                    STATE[c],
                    !(c === "s" || c === "-"),
                    null,
                ],
            });
        });
    }
}
stmts.push({
    sql: "INSERT INTO poll_runs VALUES (?,?,?,?,?,?)",
    args: ["seed", ago(1), ago(0), "success", 200, null],
});
// [type, dc, minutes ago, base, prev, outage start (minutes ago) for restocks]
const EVENTS = [
    ["CX23", "NBG1", 1, "sold-out", "available", null],
    ["CX23", "HEL1", 40, "sold-out", "available", null],
    ["CX23", "NBG1", 60, "available", "sold-out", 440],
    ["CX23", "HEL1", 100, "available", "sold-out", 480],
    ["CAX11", "FSN1", 100, "sold-out", "available", null],
    ["CPX41", "NBG1", 190, "available", "sold-out", 230],
    ["CPX41", "NBG1", 230, "sold-out", "available", null],
    ["CCX33", "FSN1", 900, "available", "sold-out", 1500],
    ["CCX33", "FSN1", 1500, "sold-out", "available", null],
];
EVENTS.forEach(([t, dc, min, base, prev, outFrom], i) => {
    stmts.push({
        sql: "INSERT INTO stock_events VALUES (?,?,?,?,?,?,?)",
        args: [
            `seed-${i}`,
            ago(min),
            t,
            dc,
            base,
            prev,
            outFrom === null ? null : ago(outFrom),
        ],
    });
});
for (let d = 59; d >= 0; d--) {
    const date = new Date(now.getTime() - d * 86_400_000)
        .toISOString()
        .slice(0, 10);
    const wave = Math.round(6 * Math.sin(d / 6));
    const rows = {
        cx: [4 + (wave > 2 ? 4 : 0), 1, 8 - (wave > 2 ? 4 : 0)],
        cax: [6, 1, 5],
        cpx: [30 + wave, 2, 18 - wave],
        ccx: [32 - Math.max(0, wave), 0, 4 + Math.max(0, wave)],
    };
    for (const [family, [a, l, s]] of Object.entries(rows)) {
        stmts.push({
            sql: "INSERT INTO daily_supply_by_family VALUES (?,?,?,?,?)",
            args: [date, family, a, l, s],
        });
    }
}
// SQLite-style ? placeholders become Postgres $1, $2, ...
const numbered = (text) => {
    let n = 0;
    return text.replace(/\?/g, () => `$${++n}`);
};
await db.begin(async (tx) => {
    for (const { sql, args } of stmts) await tx.unsafe(numbered(sql), args);
});
console.log(`seeded ${stmts.length} statements into ${host}`);
await db.end();
