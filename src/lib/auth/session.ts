import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { getAuth } from "./server";

export async function getSession() {
    const auth = await getAuth();
    return auth.api.getSession({ headers: await headers() });
}

/** Session for a page that needs a signed-in user; sends others to sign in and back. */
export async function requireSession(returnTo: string) {
    const session = await getSession();
    if (!session) redirect(`/sign-in?next=${encodeURIComponent(returnTo)}`);
    return session;
}
