// Applies pending drizzle/ migrations. Runs as Coolify's post-deployment command.
// Uses drizzle-orm's migrator (a runtime dependency) because drizzle-kit is a dev
// dependency and may not be in the production image. Same __drizzle_migrations table.
import { drizzle } from "drizzle-orm/postgres-js";
import { migrate } from "drizzle-orm/postgres-js/migrator";
import postgres from "postgres";

const url = process.env.DATABASE_URL;
if (!url) {
    console.error("DATABASE_URL is not set");
    process.exit(1);
}
const client = postgres(url, { max: 1, onnotice: () => {} });
await migrate(drizzle(client), { migrationsFolder: "drizzle" });
await client.end();
console.log("migrations applied");
