import { z } from "zod";
import { sessionEmail } from "@/lib/auth/session";
import { getDb } from "@/lib/db/client";
import { deleteFeedback } from "@/lib/feedback/store";
import {
    DISPATCH_EVENTS,
    DISPATCH_SERVER_FAMILIES,
} from "@/lib/marketing/preferences";
import {
    syncMarketingContact,
    unsubscribeMarketingContact,
} from "@/lib/marketing/resend";
import { verifyEmailToken } from "@/lib/marketing/unsubscribe-token";
import { DCS } from "@/lib/schema";

const unsubscribeSchema = z.object({
    email: z.email().transform((email) => email.toLowerCase()),
    token: z.string().optional(),
    events: z.array(z.enum(DISPATCH_EVENTS)),
    families: z.array(
        z
            .string()
            .transform((family) => family.toLowerCase())
            .refine((family) => DISPATCH_SERVER_FAMILIES.includes(family)),
    ),
    datacentres: z.array(z.enum(DCS)),
});

export async function POST(request: Request) {
    const parsed = unsubscribeSchema.safeParse(
        await request.json().catch(() => null),
    );

    if (!parsed.success) {
        return Response.json(
            {
                error:
                    parsed.error.issues[0]?.message ??
                    "Invalid unsubscribe request",
            },
            { status: 400 },
        );
    }

    const { email, token, events, families, datacentres } = parsed.data;

    // Only the address owner: a signed link from a dispatch, or a session for that address.
    const allowed =
        (token !== undefined && (await verifyEmailToken(email, token))) ||
        (await sessionEmail(request)) === email;
    if (!allowed) {
        return Response.json(
            {
                error: "This link has expired. Use the link in a recent dispatch, or sign in to manage alerts.",
            },
            { status: 403 },
        );
    }

    try {
        const fullUnsubscribe =
            events.length === 0 ||
            families.length === 0 ||
            datacentres.length === 0;

        if (fullUnsubscribe) {
            await unsubscribeMarketingContact({ email });
            // Leaving the list removes their review too.
            await deleteFeedback(await getDb(), email);
        } else {
            await syncMarketingContact({
                email,
                preferences: { events, families, datacentres },
            });
        }

        return Response.json({ ok: true, fullUnsubscribe });
    } catch (error) {
        console.error("Unsubscribe failed", error);

        return Response.json(
            { error: "Unsubscribe failed. Try again in a minute." },
            { status: 500 },
        );
    }
}
