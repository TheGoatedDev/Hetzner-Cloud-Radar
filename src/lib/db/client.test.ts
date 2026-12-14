import { describe, expect, it } from "vitest";
import { getDb } from "./client";

describe("getDb", () => {
    it("reuses one connection pool across calls", async () => {
        process.env.DATABASE_URL = "postgres://u:p@127.0.0.1:1/none";
        expect(await getDb()).toBe(await getDb());
    });
});
