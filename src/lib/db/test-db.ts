// Test only: an in-memory libsql database with every migration applied.
import { createClient } from "@libsql/client";
import { drizzle } from "drizzle-orm/libsql";
import { migrate } from "drizzle-orm/libsql/migrator";
import * as schema from "./schema";

export async function createTestDb() {
    const db = drizzle(createClient({ url: ":memory:" }), { schema });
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
