import { revalidatePath } from "next/cache";
import { getDb } from "@/lib/db/client";
import { moderateFeedback } from "@/lib/feedback/store";
import { verifyModeration } from "@/lib/feedback/token";
import { captureServer } from "@/lib/posthog-server";
import { SITE_URL } from "@/lib/site";

// Plain form POST from /feedback/moderate. GET never mutates: Discord fetches links it shows.
export async function POST(request: Request) {
    const form = await request.formData().catch(() => null);
    const t = form?.get("t");
    const claim = await verifyModeration(typeof t === "string" ? t : null);
    const result = claim
        ? await moderateFeedback(await getDb(), claim)
        : "invalid";
    if (result === "approved") {
        revalidatePath("/reviews");
        revalidatePath("/");
    }
    if (claim && result !== "stale") {
        await captureServer("feedback_moderated", { result });
    }
    return Response.redirect(
        // SITE_URL, not request.url: behind the proxy request.url can carry the internal host.
        new URL(`/feedback/moderate?result=${result}`, SITE_URL),
        303,
    );
}
