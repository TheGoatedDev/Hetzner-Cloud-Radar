import { getDb } from "@/lib/db/client";
import {
    authorized,
    exportPage,
    isWarehouseTable,
    MAX_PAGE_SIZE,
} from "@/lib/warehouse-export";

function intParam(value: string | null, fallback: number) {
    const n = Number(value ?? fallback);
    return Number.isInteger(n) && n >= 0 ? n : null;
}

// PostHog Custom REST source: GET /api/internal/warehouse/<table>?offset=&limit=
export async function GET(
    request: Request,
    { params }: { params: Promise<{ table: string }> },
) {
    if (!authorized(request.headers.get("authorization"))) {
        return new Response("unauthorized", { status: 401 });
    }
    const { table } = await params;
    if (!isWarehouseTable(table)) {
        return Response.json({ error: "unknown table" }, { status: 404 });
    }
    const url = new URL(request.url);
    const offset = intParam(url.searchParams.get("offset"), 0);
    const limit = intParam(url.searchParams.get("limit"), MAX_PAGE_SIZE);
    if (offset === null || limit === null || limit > MAX_PAGE_SIZE) {
        return Response.json(
            {
                error: `offset and limit must be integers, limit <= ${MAX_PAGE_SIZE}`,
            },
            { status: 400 },
        );
    }
    return Response.json(await exportPage(await getDb(), table, offset, limit));
}
