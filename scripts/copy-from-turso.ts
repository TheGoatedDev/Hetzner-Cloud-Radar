// One-off: copy every table from Turso into an empty, migrated Postgres.
// Usage: TURSO_DATABASE_URL=libsql://… TURSO_AUTH_TOKEN=… DATABASE_URL=postgres://… bun scripts/copy-from-turso.ts
import { createClient } from "@libsql/client";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "../src/lib/db/schema";
import { copyAll, countAll } from "../src/lib/db/turso-copy";

const need = (name: string) => {
    const v = process.env[name];
    if (!v) throw new Error(`${name} is not set`);
    return v;
};

const turso = createClient({
    url: need("TURSO_DATABASE_URL"),
    authToken: process.env.TURSO_AUTH_TOKEN,
});
const pg = postgres(need("DATABASE_URL"), { max: 1 });
const db = drizzle(pg, { schema });

const readAll = async (name: string) => {
    const rs = await turso.execute(`select * from "${name}"`);
    return rs.rows.map((r) =>
        Object.fromEntries(rs.columns.map((c, i) => [c, r[i]])),
    );
};

const copied = await copyAll(db, readAll);
const counts = await countAll(db);
let ok = true;
for (const [name, n] of Object.entries(copied)) {
    const [{ n: src }] = (
        await turso.execute(`select count(*) as n from "${name}"`)
    ).rows as unknown as { n: number }[];
    const match = Number(src) === n && counts[name] === n;
    ok &&= match;
    console.log(
        `${match ? "ok  " : "DIFF"} ${name}: turso ${src}, postgres ${counts[name]}`,
    );
}
turso.close();
await pg.end();
if (!ok) process.exit(1);
