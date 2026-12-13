// Test only: a throwaway libsql database with every migration applied.
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createClient } from "@libsql/client";
import { drizzle } from "drizzle-orm/libsql";
import { migrate } from "drizzle-orm/libsql/migrator";
import * as schema from "./schema";

export async function createTestDb() {
    // A temp file, not :memory:: libsql runs transactions on a new connection,
    // which for :memory: is a new, empty database.
    const file = join(mkdtempSync(join(tmpdir(), "radar-test-")), "db.sqlite");
    const db = drizzle(createClient({ url: `file:${file}` }), { schema });
    await migrate(db, { migrationsFolder: "drizzle" });
    return db;
}

export type TestDb = Awaited<ReturnType<typeof createTestDb>>;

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
