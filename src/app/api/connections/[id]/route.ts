import { sessionUserId, unauthorized } from "@/lib/auth/session";
import { deleteConnection } from "@/lib/connections/connections";
import { captureServer } from "@/lib/posthog-server";

export async function DELETE(
    request: Request,
    { params }: { params: Promise<{ id: string }> },
) {
    const userId = await sessionUserId(request);
    if (!userId) return unauthorized();
    const deleted = await deleteConnection(userId, (await params).id);
    if (!deleted) return Response.json({ error: "Not found" }, { status: 404 });
    await captureServer("hetzner_connection_deleted");
    return new Response(null, { status: 204 });
}
