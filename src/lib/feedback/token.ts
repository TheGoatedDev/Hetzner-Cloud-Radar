import { jwtVerify, SignJWT } from "jose";
import { getFeedbackEnv } from "@/env";

const FEEDBACK_AUD = "feedback";
const MODERATE_AUD = "feedback-moderate";

function secret() {
    return new TextEncoder().encode(getFeedbackEnv().FEEDBACK_JWT_SECRET);
}

/** Per-email feedback key. No expiry: it lives on the Resend contact; rotate the secret to revoke. */
export function signFeedbackKey(email: string) {
    return new SignJWT({})
        .setProtectedHeader({ alg: "HS256" })
        .setSubject(email.toLowerCase())
        .setAudience(FEEDBACK_AUD)
        .setIssuedAt()
        .sign(secret());
}

export async function verifyFeedbackKey(
    key: string | undefined | null,
): Promise<string | null> {
    if (!key) return null;
    try {
        const { payload } = await jwtVerify(key, secret(), {
            audience: FEEDBACK_AUD,
            algorithms: ["HS256"],
        });
        return typeof payload.sub === "string" ? payload.sub : null;
    } catch {
        return null;
    }
}

export type ModerationAction = "approve" | "reject";
export type ModerationClaim = {
    id: string;
    rev: number;
    action: ModerationAction;
};

/** One-click moderation link from Discord; tied to a revision so an old link can't approve newer text. */
export function signModeration(claim: ModerationClaim) {
    return new SignJWT({ rev: claim.rev, action: claim.action })
        .setProtectedHeader({ alg: "HS256" })
        .setSubject(claim.id)
        .setAudience(MODERATE_AUD)
        .setIssuedAt()
        .setExpirationTime("30d")
        .sign(secret());
}

export async function verifyModeration(
    token: string | undefined | null,
): Promise<ModerationClaim | null> {
    if (!token) return null;
    try {
        const { payload } = await jwtVerify(token, secret(), {
            audience: MODERATE_AUD,
            algorithms: ["HS256"],
        });
        const { sub, rev, action } = payload;
        if (
            typeof sub !== "string" ||
            typeof rev !== "number" ||
            (action !== "approve" && action !== "reject")
        )
            return null;
        return { id: sub, rev, action };
    } catch {
        return null;
    }
}
