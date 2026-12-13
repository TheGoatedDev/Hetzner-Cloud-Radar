import { analyticsId } from "@/lib/analytics-consent";
import { sessionUserId, unauthorized } from "@/lib/auth/session";
import { addConnection, connectionInput } from "@/lib/connections/connections";
import { captureServer } from "@/lib/posthog-server";

export async function POST(request: Request) {
    const userId = await sessionUserId(request);
    if (!userId) return unauthorized();
    const parsed = connectionInput.safeParse(
        await request.json().catch(() => null),
    );
    if (!parsed.success) {
        return Response.json(
            { error: parsed.error.issues[0]?.message ?? "Invalid connection" },
            { status: 400 },
        );
    }
    const result = await addConnection(userId, parsed.data);
    if (!result.ok) {
        await captureServer(
            "hetzner_connection_rejected",
            {
                reason: result.error,
            },
            analyticsId(request.headers, userId),
        );
        return Response.json({ error: result.error }, { status: 422 });
    }
    await captureServer(
        "hetzner_connection_added",
        {},
        analyticsId(request.headers, userId),
    );
    return Response.json({ id: result.id }, { status: 201 });
}
