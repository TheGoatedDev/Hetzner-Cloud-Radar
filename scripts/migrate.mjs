// Applies pending drizzle/ migrations. Runs as Coolify's post-deployment command.
// Uses drizzle-orm's migrator (a runtime dependency) because drizzle-kit is a dev
// dependency and may not be in the production image. Same __drizzle_migrations table.
import { createClient } from "@libsql/client";
import { drizzle } from "drizzle-orm/libsql";
import { migrate } from "drizzle-orm/libsql/migrator";

const url = process.env.TURSO_DATABASE_URL;
if (!url) {
    console.error("TURSO_DATABASE_URL is not set");
    process.exit(1);
}
const client = createClient({ url, authToken: process.env.TURSO_AUTH_TOKEN });
await migrate(drizzle(client), { migrationsFolder: "drizzle" });
client.close();
console.log("migrations applied");
