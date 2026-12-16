import { getAuth } from "@/lib/auth/server";
import { verifyFeedbackKey } from "./token";

/** Whose review this is: the email link's key, else the signed-in user. */
export async function feedbackEmail(
    key: string | undefined | null,
    headers: Headers,
): Promise<string | null> {
    const fromKey = await verifyFeedbackKey(key);
    if (fromKey) return fromKey;
    const session = await (await getAuth()).api.getSession({ headers });
    return session?.user.email.toLowerCase() ?? null;
}
