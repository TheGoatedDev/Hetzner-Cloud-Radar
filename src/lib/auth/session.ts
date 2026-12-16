import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { event } from "@/lib/telemetry/event";
import { getAuth } from "./server";

export async function getSession() {
    // headers() first: it marks the page dynamic before the DB is touched at build time.
    const requestHeaders = await headers();
    const auth = await getAuth();
    const session = await auth.api.getSession({ headers: requestHeaders });
    if (session) event.set({ "user.id": session.user.id });
    return session;
}

/** Session for a page that needs a signed-in user; sends others to sign in and back. */
export async function requireSession(returnTo: string) {
    const session = await getSession();
    if (!session) redirect(`/sign-in?next=${encodeURIComponent(returnTo)}`);
    return session;
}

/** User id for an API request, or null when not signed in. */
export async function sessionUserId(request: Request): Promise<string | null> {
    const auth = await getAuth();
    const session = await auth.api.getSession({ headers: request.headers });
    if (session) event.set({ "user.id": session.user.id });
    return session?.user.id ?? null;
}

/** Lower-cased email of the signed-in user for an API request, or null. */
export async function sessionEmail(request: Request): Promise<string | null> {
    const auth = await getAuth();
    const session = await auth.api.getSession({ headers: request.headers });
    return session?.user.email.toLowerCase() ?? null;
}

export const unauthorized = () =>
    Response.json({ error: "Sign in first." }, { status: 401 });
