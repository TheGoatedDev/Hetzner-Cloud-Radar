// Test only: a throwaway in-process Postgres (PGlite) with every migration applied.
import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import type { Db } from "./client";
import * as schema from "./schema";

export async function createTestDb(): Promise<Db> {
    const db = drizzle(new PGlite(), { schema });
    await migrate(db, { migrationsFolder: "drizzle" });
    return db;
}

export type TestDb = Db;

export async function insertTestUser(db: TestDb, id = "u1") {
    const now = new Date();
    await db.insert(schema.user).values({
        id,
        name: id,
        email: `${id}@example.com`,
        emailVerified: true,
        createdAt: now,
        updatedAt: now,
    });
    return id;
}
