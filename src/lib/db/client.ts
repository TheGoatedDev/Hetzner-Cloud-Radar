import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";

/** Any Postgres-backed Drizzle db with our schema: postgres-js in prod, PGlite in tests. */
export type Db = PgDatabase<PgQueryResultHKT, typeof schema>;

// One pool per process. On globalThis so dev hot reloads do not leak pools.
const g = globalThis as { radarDb?: Db };

export async function getDb(): Promise<Db> {
    if (g.radarDb) return g.radarDb;
    const url = process.env.DATABASE_URL;
    if (!url) throw new Error("DATABASE_URL is not set");
    g.radarDb = drizzle(postgres(url, { max: 5 }), { schema });
    return g.radarDb;
}
