import { z } from "zod";
import { analyticsId } from "@/lib/analytics-consent";
import { sessionUserId, unauthorized } from "@/lib/auth/session";
import { captureServer } from "@/lib/posthog-server";
import { updateSnipe } from "@/lib/snipes/snipes";

const action = z.discriminatedUnion("action", [
    z.object({ action: z.literal("cancel") }),
    z.object({ action: z.literal("resume") }),
    z.object({
        action: z.literal("dry-run"),
        dryRun: z.boolean(),
        confirmBilling: z.boolean().optional(),
    }),
]);

export async function PATCH(
    request: Request,
    { params }: { params: Promise<{ id: string }> },
) {
    const userId = await sessionUserId(request);
    if (!userId) return unauthorized();
    const parsed = action.safeParse(await request.json().catch(() => null));
    if (!parsed.success)
        return Response.json({ error: "Invalid action" }, { status: 400 });
    const result = await updateSnipe(userId, (await params).id, parsed.data);
    if (!result.ok)
        return Response.json(
            { error: result.error },
            { status: result.status },
        );
    const { action: kind } = parsed.data;
    await captureServer(
        kind === "cancel"
            ? "snipe_cancelled"
            : kind === "resume"
              ? "snipe_resumed"
              : "snipe_dry_run_changed",
        kind === "dry-run" ? { dry_run: parsed.data.dryRun } : {},
        analyticsId(request.headers, userId),
    );
    return new Response(null, { status: 204 });
}
