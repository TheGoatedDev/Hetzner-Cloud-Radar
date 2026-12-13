import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { nextCookies } from "better-auth/next-js";
import { captcha, magicLink } from "better-auth/plugins";
import { analyticsId } from "@/lib/analytics-consent";
import { getDb } from "@/lib/db/client";
import * as schema from "@/lib/db/schema";
import { captureServer } from "@/lib/posthog-server";
import { SITE_URL } from "@/lib/site";
import { deleteUserData } from "./delete-user-data";
import { sendAuthEmail } from "./email";

async function createAuth() {
    const db = await getDb();
    const turnstileSecret = process.env.TURNSTILE_SECRET_KEY;
    return betterAuth({
        baseURL: process.env.BETTER_AUTH_URL ?? SITE_URL,
        secret: process.env.BETTER_AUTH_SECRET,
        database: drizzleAdapter(db, { provider: "sqlite", schema }),
        user: {
            deleteUser: {
                enabled: true,
                beforeDelete: async (user) => deleteUserData(user.id),
                afterDelete: async (user, request) =>
                    captureServer(
                        "account_deleted",
                        {},
                        analyticsId(request?.headers, user.id),
                    ),
                sendDeleteAccountVerification: async ({ user, url }) =>
                    sendAuthEmail({
                        to: user.email,
                        subject:
                            "Confirm deleting your Hetzner Cloud Radar account",
                        action: "Delete my account",
                        intro: "Someone asked to delete your Hetzner Cloud Radar account. This removes your Hetzner connections and Hosted snipes. Servers already created stay in your Hetzner project.",
                        url,
                    }),
            },
        },
        databaseHooks: {
            user: {
                create: {
                    after: async (user, ctx) =>
                        captureServer(
                            "auth_signed_up",
                            {},
                            analyticsId(ctx?.headers, user.id),
                        ),
                },
            },
            session: {
                create: {
                    after: async (session, ctx) =>
                        captureServer(
                            "auth_signed_in",
                            {},
                            analyticsId(ctx?.headers, session.userId),
                        ),
                },
            },
        },
        plugins: [
            magicLink({
                expiresIn: 15 * 60,
                sendMagicLink: async ({ email, url }) =>
                    sendAuthEmail({
                        to: email,
                        subject: "Your Hetzner Cloud Radar sign-in link",
                        action: "Sign in",
                        intro: "Use this link to sign in to Hetzner Cloud Radar. It works once and expires in 15 minutes.",
                        url,
                    }),
            }),
            ...(turnstileSecret
                ? [
                      captcha({
                          provider: "cloudflare-turnstile",
                          secretKey: turnstileSecret,
                          endpoints: ["/sign-in/magic-link"],
                      }),
                  ]
                : []),
            nextCookies(),
        ],
    });
}

type Auth = Awaited<ReturnType<typeof createAuth>>;
let auth: Promise<Auth> | undefined;

/** Lazily built so `next build` does not need DB env vars. */
export function getAuth(): Promise<Auth> {
    auth ??= createAuth();
    return auth;
}
