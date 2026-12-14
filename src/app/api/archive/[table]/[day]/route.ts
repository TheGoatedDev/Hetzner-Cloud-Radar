import { and, eq } from "drizzle-orm";
import { isArchiveTable } from "@/lib/archive/archive";
import { getArchiveStore } from "@/lib/archive/s3";
import { sessionUserId, unauthorized } from "@/lib/auth/session";
import { getDb } from "@/lib/db/client";
import { dataArchives } from "@/lib/db/schema";

// Signed-in users only: redirects to a short-lived presigned URL for one archive file.
export async function GET(
    request: Request,
    { params }: { params: Promise<{ table: string; day: string }> },
) {
    if (!(await sessionUserId(request))) return unauthorized();
    const { table, day } = await params;
    const store = getArchiveStore();
    if (!store) {
        return Response.json({ error: "archive offline" }, { status: 503 });
    }
    const [row] = isArchiveTable(table)
        ? await (await getDb())
              .select({ objectKey: dataArchives.objectKey })
              .from(dataArchives)
              .where(
                  and(
                      eq(dataArchives.tableName, table),
                      eq(dataArchives.dateUtc, day),
                  ),
              )
        : [];
    if (!row) return Response.json({ error: "not found" }, { status: 404 });
    return new Response(null, {
        status: 302,
        headers: {
            location: await store.downloadUrl(row.objectKey),
            "cache-control": "private, no-store",
        },
    });
}
