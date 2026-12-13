import { analyticsId } from "@/lib/analytics-consent";
import { sessionUserId, unauthorized } from "@/lib/auth/session";
import {
    connectionInput,
    deleteConnection,
    reconnect,
} from "@/lib/connections/connections";
import { captureServer } from "@/lib/posthog-server";

export async function DELETE(
    request: Request,
    { params }: { params: Promise<{ id: string }> },
) {
    const userId = await sessionUserId(request);
    if (!userId) return unauthorized();
    const deleted = await deleteConnection(userId, (await params).id);
    if (!deleted) return Response.json({ error: "Not found" }, { status: 404 });
    await captureServer(
        "hetzner_connection_deleted",
        {},
        analyticsId(request.headers, userId),
    );
    return new Response(null, { status: 204 });
}

export async function PUT(
    request: Request,
    { params }: { params: Promise<{ id: string }> },
) {
    const userId = await sessionUserId(request);
    if (!userId) return unauthorized();
    const parsed = connectionInput
        .pick({ token: true })
        .safeParse(await request.json().catch(() => null));
    if (!parsed.success) {
        return Response.json(
            { error: parsed.error.issues[0]?.message ?? "Invalid token" },
            { status: 400 },
        );
    }
    const result = await reconnect(
        userId,
        (await params).id,
        parsed.data.token,
    );
    if (!result.ok)
        return Response.json(
            { error: result.error },
            { status: result.status },
        );
    return new Response(null, { status: 204 });
}
