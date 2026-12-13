import { analyticsId } from "@/lib/analytics-consent";
import { sessionUserId, unauthorized } from "@/lib/auth/session";
import { captureServer } from "@/lib/posthog-server";
import { createSnipe } from "@/lib/snipes/snipes";

export async function POST(request: Request) {
    const userId = await sessionUserId(request);
    if (!userId) return unauthorized();
    const body = await request.json().catch(() => null);
    const result = await createSnipe(userId, body);
    if (!result.ok)
        return Response.json({ error: result.error }, { status: 400 });
    await captureServer(
        "snipe_created",
        {
            candidates: Array.isArray(body?.target) ? body.target.length : 0,
            count: body?.count,
            dry_run: Boolean(body?.dryRun),
        },
        analyticsId(request.headers, userId),
    );
    return Response.json({ id: result.id }, { status: 201 });
}
